/**
 * Singularity Cascade — Core Simulation Engine
 * Manages state, BigNumber math, 3-currency prestige cascade, challenges,
 * dilation, automation, offline catchup, and save serialization.
 */
(function (global) {
  'use strict';

  const SAVE_KEY = 'singularity_cascade_save_v1';

  class GameEngine {
    constructor(audio) {
      this.audio = audio || null;
      this.data = global.GAME_DATA;
      this.BN = global.BN;
      this.state = this.createDefaultState();
      this.derived = {};
      this.historySamples = []; // { t, logQ, logAM, logCH }
      this.lastSampleTime = 0;
      this.autoTickAcc = 0;
      this.saveAcc = 0;
      this.listeners = new Set();
    }

    createDefaultState() {
      const BN = this.BN;
      return {
        version: 1,
        startedAt: Date.now(),
        lastTickAt: Date.now(),
        totalRealTime: 0,      // seconds elapsed (real + offline)
        totalSimTime: 0,       // seconds including Warp Overclock
        collapseTime: 0,       // seconds in current Collapse
        foldTime: 0,           // seconds in current Time-Fold

        // 3 Primary Currencies
        quanta: BN.from(10),
        peakQuanta: BN.from(10),
        totalQuanta: BN.from(10),

        antimatter: BN.from(0),
        peakAntimatter: BN.from(0),
        totalAntimatter: BN.from(0),
        collapses: 0,

        chronons: BN.from(0),
        peakChronons: BN.from(0),
        totalChronons: BN.from(0),
        timeFolds: 0,

        // Secondary Systems
        tachyonFlux: BN.from(0),
        omegaEnergy: BN.from(0),
        dilated: false,
        overdriveHeat: 0,      // 0..1
        manualClicks: 0,

        // Warp Capacitor (seconds of stored real-time charge)
        warpCharge: 900,       // Start with 15m bonus charge!
        warpActive: false,

        // 8 Reactor Tiers
        tiers: this.data.TIERS.map(() => ({
          amount: BN.from(0),
          bought: 0,
        })),
        accelerator: 0,

        // Upgrades & Progress
        amUpgrades: {},        // id -> true
        epochNodes: {},        // id -> true
        milestones: {},        // id -> true
        qcCompleted: {},       // id -> true
        ctCompleted: {},       // id -> true
        omegaSegments: {},     // id -> true
        activeChallenge: null, // 'qc1'..'qc6' or 'ct1'..'ct5' or null

        // Repeatables
        repAm1: 0,
        repAm2: 0,
        repCh1: 0,
        repCh2: 0,
        repCh3: 0,

        // Automation Settings
        auto: {
          tiers: [true, true, true, true, true, true, true, true],
          accel: true,
          collapseEnabled: false,
          collapseThreshold: '1e6', // AM gain threshold
          foldEnabled: false,
          foldThreshold: '1e4',     // CH gain threshold
          sinksEnabled: false,
        },

        // Victory & Preferences
        victoryAchieved: false,
        victoryTime: null,     // totalRealTime at first victory
        notation: 'scientific',
        soundEnabled: true,
        tutorialHidden: false,
      };
    }

    onEvent(fn) {
      this.listeners.add(fn);
    }

    emit(type, payload) {
      for (const fn of this.listeners) {
        try { fn(type, payload); } catch (_) {}
      }
    }

    // ---------- Helpers & Upgrades Check ----------
    hasAM(id) {
      if (this.state.activeChallenge === 'ct1') {
        if (id !== 'am5' && id !== 'am9' && id !== 'am10' && id !== 'am18') return false;
      }
      return !!this.state.amUpgrades[id];
    }

    hasEpoch(id) {
      if (this.state.activeChallenge === 'ct4' && id.startsWith('ed')) return false;
      return !!this.state.epochNodes[id];
    }

    hasMilestone(id) {
      return !!this.state.milestones[id];
    }

    hasQC(id) {
      return !!this.state.qcCompleted[id];
    }

    hasCT(id) {
      return !!this.state.ctCompleted[id];
    }

    hasSeg(id) {
      return !!this.state.omegaSegments[id];
    }

    segCount() {
      let c = 0;
      for (const seg of this.data.OMEGA_SEGMENTS) {
        if (this.state.omegaSegments[seg.id]) c++;
      }
      return c;
    }

    qcCount() {
      let c = 0;
      for (const q of this.data.QUANTUM_CHALLENGES) {
        if (this.state.qcCompleted[q.id]) c++;
      }
      return c;
    }

    epochCount() {
      return Object.keys(this.state.epochNodes).length;
    }

    // ---------- Tier Costs & Multipliers ----------
    getBulk10Mult() {
      let m = 2.2;
      if (this.hasAM('am2')) m = 2.9;
      if (this.hasAM('am12')) m = 4.2;
      if (this.hasEpoch('ea1')) m += 1.2;
      if (this.hasEpoch('ea4')) m = 6.5 + this.epochCount() * 0.04;
      m += this.state.repAm2 * 0.25;
      if (this.hasCT('ct2')) m += 1.5;
      if (this.hasSeg('seg2')) m += 2.5;
      return m;
    }

    getTierCostStep(i) {
      let step = this.data.TIERS[i].costStep;
      if (this.state.activeChallenge === 'qc4') {
        step = Math.pow(step, 1.45);
      } else if (this.hasQC('qc4')) {
        step = Math.pow(step, 0.82);
      }
      return step;
    }

    getTierBaseCost(i) {
      const BN = this.BN;
      let base = BN.from(this.data.TIERS[i].baseCost);
      if (i === 0 && this.state.activeChallenge === 'qc5') {
        base = BN.from('1e6');
      }
      if (this.hasEpoch('ea2')) {
        base = BN.max(1, base.div(1e4));
      }
      return base;
    }

    getTierGroupUnitCost(i, group) {
      const BN = this.BN;
      const step = this.getTierCostStep(i);
      const base = this.getTierBaseCost(i);
      const effGroup = group <= 15 ? group : group + 0.04 * Math.pow(group - 15, 2);
      return base.mul(BN.pow10(effGroup * Math.log10(step)));
    }

    getTierCost(i) {
      const group = Math.floor(this.state.tiers[i].bought / 10);
      return this.getTierGroupUnitCost(i, group);
    }

    getAccelCost() {
      const BN = this.BN;
      const step = this.hasAM('am17') ? 8 : 10;
      return BN.from(1e3).mul(BN.pow10(this.state.accelerator * Math.log10(step)));
    }

    getAccelBasePower() {
      let p = 1.18;
      if (this.hasAM('am4')) p = 1.28;
      if (this.hasQC('qc1')) p += 0.08;
      if (this.hasAM('am17')) p = 1.45 + (this.hasQC('qc1') ? 0.08 : 0);
      if (this.hasSeg('seg2')) p += 0.35;
      return p;
    }

    // ---------- Buying Actions (O(1) Max) ----------
    buyTier(i, mode = 'one', silent = false) {
      if (this.state.activeChallenge === 'ct2' && i > 0) return 0;
      const BN = this.BN;
      const tier = this.state.tiers[i];
      let purchased = 0;

      if (mode === 'one') {
        const cost = this.getTierCost(i);
        if (this.state.quanta.gte(cost)) {
          this.state.quanta = this.state.quanta.subClamp(cost);
          tier.amount = tier.amount.add(1);
          tier.bought += 1;
          purchased = 1;
        }
      } else if (mode === 'ten') {
        const rem = 10 - (tier.bought % 10);
        const unitCost = this.getTierCost(i);
        const fullCost = unitCost.mul(rem);
        if (this.state.quanta.gte(fullCost)) {
          this.state.quanta = this.state.quanta.subClamp(fullCost);
          tier.amount = tier.amount.add(rem);
          tier.bought += rem;
          purchased = rem;
        } else {
          const canBuy = Math.min(rem, Math.floor(this.state.quanta.div(unitCost).toNumber()));
          if (canBuy >= 1) {
            this.state.quanta = this.state.quanta.subClamp(unitCost.mul(canBuy));
            tier.amount = tier.amount.add(canBuy);
            tier.bought += canBuy;
            purchased = canBuy;
          }
        }
      } else if (mode === 'max') {
        const rem = 10 - (tier.bought % 10);
        let c0 = this.getTierCost(i);
        if (this.state.quanta.lt(c0)) return 0;

        // Finish partial 10-group first
        const remCost = c0.mul(rem);
        if (this.state.quanta.lt(remCost)) {
          const can = Math.min(rem - 1, Math.floor(this.state.quanta.div(c0).toNumber()));
          if (can >= 1) {
            this.state.quanta = this.state.quanta.subClamp(c0.mul(can));
            tier.amount = tier.amount.add(can);
            tier.bought += can;
            purchased += can;
          }
        } else {
          this.state.quanta = this.state.quanta.subClamp(remCost);
          tier.amount = tier.amount.add(rem);
          tier.bought += rem;
          purchased += rem;

          // Binary search how many full 10-packs can be bought starting at group g
          const g = Math.floor(tier.bought / 10);
          const packCost = (grp) => this.getTierGroupUnitCost(i, grp).mul(10);

          if (this.state.quanta.gte(packCost(g))) {
            let lo = 1;
            let hi = 1;
            while (hi < 1e7 && this.state.quanta.gte(packCost(g + hi - 1))) {
              lo = hi;
              hi *= 2;
            }
            while (lo < hi) {
              const mid = Math.floor((lo + hi + 1) / 2);
              if (this.state.quanta.gte(packCost(g + mid - 1))) lo = mid;
              else hi = mid - 1;
            }

            // Sum top 5 packs for exact subtraction within 1e-10
            let totalSpent = BN.from(0);
            const startSum = Math.max(0, lo - 5);
            for (let p = startSum; p < lo; p++) {
              totalSpent = totalSpent.add(packCost(g + p));
            }
            while (lo > 0 && this.state.quanta.lt(totalSpent)) {
              lo--;
              totalSpent = BN.from(0);
              const s2 = Math.max(0, lo - 5);
              for (let p = s2; p < lo; p++) {
                totalSpent = totalSpent.add(packCost(g + p));
              }
            }

            if (lo > 0) {
              this.state.quanta = this.state.quanta.subClamp(totalSpent);
              const addAmt = lo * 10;
              tier.amount = tier.amount.add(addAmt);
              tier.bought += addAmt;
              purchased += addAmt;
            }
          }

          // Buy up to 9 singles in current group
          const cNow = this.getTierCost(i);
          if (this.state.quanta.gte(cNow)) {
            const singles = Math.min(9, Math.floor(this.state.quanta.div(cNow).toNumber()));
            if (singles >= 1) {
              this.state.quanta = this.state.quanta.subClamp(cNow.mul(singles));
              tier.amount = tier.amount.add(singles);
              tier.bought += singles;
              purchased += singles;
            }
          }
        }
      }

      if (purchased > 0 && !silent && this.audio) {
        this.audio.playBuy(i);
      }
      return purchased;
    }

    buyAccel(mode = 'max', silent = false) {
      if (this.state.activeChallenge === 'qc1') return 0;
      const BN = this.BN;
      const step = this.hasAM('am17') ? 8 : 10;
      const logStep = Math.log10(step);

      if (mode === 'one') {
        const cost = this.getAccelCost();
        if (this.state.quanta.gte(cost)) {
          this.state.quanta = this.state.quanta.subClamp(cost);
          this.state.accelerator += 1;
          if (!silent && this.audio) this.audio.playBuy(2);
          return 1;
        }
        return 0;
      }

      const c0 = this.getAccelCost();
      if (this.state.quanta.lt(c0)) return 0;
      const logQ = this.state.quanta.log10();
      const logC0 = c0.log10();
      let k = Math.floor((logQ + Math.log10(step - 1) - logC0) / logStep);
      if (k < 1) k = 1;

      const costFor = (n) => {
        if (n <= 0) return BN.from(0);
        if (n * logStep > 16) {
          return c0.mul(BN.pow10((n - 1) * logStep)).mul(step / (step - 1));
        }
        return c0.mul((Math.pow(step, n) - 1) / (step - 1));
      };

      while (k > 0 && this.state.quanta.lt(costFor(k))) k--;
      while (k < 1e9 && this.state.quanta.gte(costFor(k + 1))) k++;

      if (k > 0) {
        this.state.quanta = this.state.quanta.subClamp(costFor(k));
        this.state.accelerator += k;
        if (!silent && this.audio) this.audio.playBuy(2);
      }
      return k;
    }

    buyAllMax() {
      let total = 0;
      for (let i = 7; i >= 0; i--) {
        total += this.buyTier(i, 'max', true);
      }
      total += this.buyAccel('max', true);
      if (total > 0 && this.audio) this.audio.playBuy(4);
      return total;
    }

    // ---------- Production & Currency Formulas ----------
    computeDerived() {
      const BN = this.BN;
      const st = this.state;

      // Overdrive multiplier
      let overdriveCap = this.hasAM('am3') ? 10 : 3;
      if (this.hasQC('qc5')) overdriveCap = Math.max(overdriveCap, 15);
      let heat = st.overdriveHeat;
      if (this.hasQC('qc5')) heat = 1;
      if (st.activeChallenge === 'qc5') heat = 0;
      const overdriveMult = 1 + (overdriveCap - 1) * heat;

      // Accelerator multiplier
      let accelMult = BN.from(1);
      if (st.activeChallenge !== 'qc1') {
        const baseP = this.getAccelBasePower();
        accelMult = BN.pow10(st.accelerator * Math.log10(baseP));
        if (st.activeChallenge === 'ct5') accelMult = accelMult.pow(0.5);
      }

      // Global Quanta Multiplier
      let globalQMult = BN.from(overdriveMult).mul(accelMult);
      if (this.hasAM('am1')) globalQMult = globalQMult.mul(5);
      if (this.hasAM('am6')) {
        globalQMult = globalQMult.mul(st.antimatter.add(1).pow(0.65));
      }
      if (this.hasAM('am19')) {
        globalQMult = globalQMult.mul(BN.pow10(this.qcCount() * 3));
      }
      if (this.hasQC('qc1')) globalQMult = globalQMult.mul(40);
      if (this.hasQC('qc5')) globalQMult = globalQMult.mul(1e5);
      if (this.hasQC('qc3')) {
        const timeBoost = Math.min(1e4, Math.pow(1 + st.collapseTime, 1.5));
        globalQMult = globalQMult.mul(timeBoost);
      }
      if (st.activeChallenge === 'qc3') {
        const decay = 1 + Math.pow(st.collapseTime, 2.2);
        globalQMult = globalQMult.div(decay);
      }

      // Epoch & Milestones & Repeatables on Q
      if (this.hasEpoch('e0')) globalQMult = globalQMult.mul(100);
      if (this.hasEpoch('ea2')) globalQMult = globalQMult.mul(1e4);
      if (this.hasEpoch('ed2') && st.activeChallenge !== 'ct4') {
        globalQMult = globalQMult.mul(st.chronons.add(1).pow(1.2));
      }
      if (st.repAm1 > 0) globalQMult = globalQMult.mul(BN.pow10(st.repAm1 * Math.log10(3)));
      if (st.repCh1 > 0) globalQMult = globalQMult.mul(BN.pow10(st.repCh1 * Math.log10(5)));

      // Tachyon Flux Exponent Bonus
      const rawTfLog = st.tachyonFlux.add(1).log10();
      let tfSlope = 0.014;
      let tfCap = 0.16;
      if (this.hasEpoch('ex3')) { tfSlope *= 2.0; tfCap += 0.10; }
      if (this.hasCT('ct3')) { tfSlope *= 1.5; tfCap += 0.08; }
      if (this.hasSeg('seg4')) { tfSlope *= 1.4; tfCap += 0.10; }
      const fluxExpBonus = Math.min(tfCap, rawTfLog * tfSlope);

      // Global Quanta Exponent
      let qExp = 1.0;
      if (this.hasAM('am20')) qExp += 0.04;
      if (this.hasQC('qc6')) qExp += 0.045;
      if (this.hasEpoch('ea5')) qExp += 0.055;
      if (this.hasEpoch('ed3')) qExp += Math.min(0.06, st.timeFolds * 0.002);
      if (this.hasEpoch('ed5')) qExp += 0.04;
      if (this.hasMilestone('cm8')) qExp += 0.03;
      if (this.hasMilestone('cm11')) qExp += 0.05;
      if (this.hasCT('ct1')) qExp += 0.05;
      if (this.hasCT('ct5')) qExp += 0.09;
      if (this.hasSeg('seg1')) qExp += 0.05;
      if (this.hasSeg('seg6')) qExp += 0.09;
      if (this.hasSeg('seg7')) qExp += 0.11;
      qExp += fluxExpBonus;

      // Dilation or Challenge Exponent Penalties
      const isDilated = st.dilated || st.activeChallenge === 'ct3';
      if (isDilated) {
        let dilPow = st.activeChallenge === 'ct3' ? 0.60 : (this.hasEpoch('ec4') ? 0.72 : 0.65);
        qExp *= dilPow;
      }
      if (st.activeChallenge === 'qc6') qExp *= 0.55;
      if (st.activeChallenge === 'ct5') qExp *= 0.50;

      // Per-Tier Multipliers & Rates
      const bulkBase = this.getBulk10Mult();
      const logBulk = Math.log10(bulkBase);
      const tierMults = [];
      const tierRates = [];

      // Hyper-Cascade feedback from T8
      const t8AmtLog = st.tiers[7].amount.add(1).log10();

      for (let i = 0; i < 8; i++) {
        if (st.activeChallenge === 'ct2' && i > 0) {
          tierMults.push(BN.from(0));
          tierRates.push(BN.from(0));
          continue;
        }
        const t = st.tiers[i];
        const tens = Math.floor(t.bought / 10);
        let mult = BN.pow10(tens * logBulk);

        if (i < 4 && this.hasAM('am7')) mult = mult.mul(50);
        if (i >= 4 && this.hasAM('am8')) mult = mult.mul(50);
        if (i === 0 && this.hasQC('qc2')) mult = mult.mul(250);
        if (i === 0 && this.hasCT('ct2')) mult = mult.mul(1e25);
        if (i >= 4 && this.hasAM('am16')) {
          const lq = Math.max(1, st.quanta.add(1).log10());
          mult = mult.mul(Math.pow(1 + lq, 3.5));
        }
        if (i === 0 && this.hasEpoch('ea3') && t8AmtLog > 0) {
          mult = mult.mul(BN.pow10(t8AmtLog * 0.04));
        }
        if (this.hasEpoch('ex1')) {
          mult = mult.mul(BN.pow10(t8AmtLog * 0.03));
        }
        if (this.hasSeg('seg6')) {
          mult = mult.mul(BN.pow10(t8AmtLog * 0.06));
        }
        if (i > 0 && st.activeChallenge === 'qc2') {
          mult = mult.mul(0.01);
        } else if (i > 0 && this.hasQC('qc2')) {
          mult = mult.mul(6);
        }

        mult = mult.mul(globalQMult);
        tierMults.push(mult);

        const baseProd = this.data.TIERS[i].baseProd;
        const rate = t.amount.mul(baseProd).mul(mult);
        tierRates.push(rate);
      }

      // Apply Global Quanta Exponent & Vacuum Impedance Softcap to Q/s (tierRates[0])
      let rawQRate = tierRates[0];
      if (rawQRate.gt(1)) {
        rawQRate = rawQRate.pow(qExp);
      }

      // Vacuum Impedance Softcap (Era II-VI multi-stage threshold)
      let impStart = 120;
      if (this.hasQC('qc6')) impStart = 350;
      if (this.hasEpoch('ea5')) impStart = 900;
      if (this.hasSeg('seg1')) impStart = 2500;
      if (this.hasEpoch('ex1')) impStart += 4500;
      if (this.hasSeg('seg2')) impStart += 3000;
      if (this.hasCT('ct4')) impStart += 5000;
      if (this.hasSeg('seg4')) impStart += 6000;
      if (this.hasSeg('seg5')) impStart += 12000;
      if (this.hasSeg('seg6')) impStart += 28000;
      if (this.hasSeg('seg7')) impStart += 45000;

      let impPow = 0.58;
      if (this.hasEpoch('ed4')) impPow += 0.06;
      if (this.hasCT('ct4')) impPow += 0.05;
      if (this.hasSeg('seg2')) impPow += 0.02;
      if (this.hasSeg('seg3')) impPow += 0.02;
      if (this.hasSeg('seg4')) impPow += 0.02;
      if (this.hasSeg('seg5')) impPow += 0.02;
      if (this.hasSeg('seg6')) impPow += 0.02;
      if (this.hasSeg('seg7')) impPow += 0.01;
      impPow = Math.min(0.80, impPow);

      let softcappedQRate = rawQRate;
      const rawQLog = rawQRate.log10();
      if (rawQLog > impStart) {
        const effLog = impStart + Math.pow(rawQLog - impStart, impPow);
        softcappedQRate = BN.pow10(effLog);
      }

      // Antimatter Pending Gain
      const qLog = st.quanta.log10();
      let amGain = BN.from(0);
      if (qLog >= 18) {
        let amExp = 0.15;
        if (this.hasAM('am20')) amExp += 0.03;
        if (this.hasEpoch('eb3')) amExp += 0.035;
        if (this.hasEpoch('ed5')) amExp += 0.03;
        if (this.hasMilestone('cm12')) amExp += 0.04;
        if (this.hasCT('ct5')) amExp += 0.05;
        if (this.hasSeg('seg3')) amExp += 0.05;

        let amMult = BN.from(1);
        if (this.hasAM('am11')) amMult = amMult.mul(10);
        if (this.hasAM('am15')) amMult = amMult.mul(Math.pow(1 + st.collapses, 1.0));
        if (this.hasAM('am18')) amMult = amMult.mul(50);
        if (this.hasAM('am19')) amMult = amMult.mul(BN.pow10(this.qcCount() * 1.5));
        if (this.hasQC('qc6')) amMult = amMult.mul(1e4);
        if (this.hasEpoch('e0')) amMult = amMult.mul(5);
        if (this.hasEpoch('eb2')) amMult = amMult.mul(100);
        if (this.hasEpoch('ed1')) amMult = amMult.mul(Math.pow(1 + qLog, 2.0));
        if (this.hasCT('ct1')) amMult = amMult.mul(1e6);
        if (st.repCh1 > 0) amMult = amMult.mul(BN.pow10(st.repCh1 * Math.log10(2)));

        let rawAMLog = (qLog - 16) * amExp + amMult.log10();
        if (st.activeChallenge === 'ct5') rawAMLog *= 0.5;

        // Antimatter Horizon Softcap above 1e100
        let amSoftPow = 0.62;
        if (this.hasEpoch('eb4')) amSoftPow += 0.14;
        if (this.hasMilestone('cm10')) amSoftPow += 0.07;
        if (this.hasSeg('seg3')) amSoftPow += 0.09;
        amSoftPow = Math.min(0.92, amSoftPow);

        if (rawAMLog > 100) {
          rawAMLog = 100 + Math.pow(rawAMLog - 100, amSoftPow);
        }
        amGain = BN.pow10(rawAMLog).floor();
      }

      // Chronon Pending Gain
      const amLog = st.antimatter.log10();
      let chGain = BN.from(0);
      if (amLog >= 45) {
        let chExp = 0.12;
        if (this.hasEpoch('ed5')) chExp += 0.03;
        if (this.hasEpoch('ex2')) chExp += 0.04;
        if (this.hasMilestone('cm12')) chExp += 0.04;
        if (this.hasCT('ct5')) chExp += 0.04;
        if (this.hasSeg('seg5')) chExp += 0.055;

        let chMult = BN.from(1);
        if (this.hasEpoch('ec5')) chMult = chMult.mul(25);
        if (this.hasEpoch('eb5')) chMult = chMult.mul(Math.pow(1 + amLog, 1.6));
        if (st.repCh2 > 0) chMult = chMult.mul(BN.pow10(st.repCh2 * Math.log10(1.5)));
        if (this.hasSeg('seg7')) chMult = chMult.mul(Math.pow(1 + qLog, 1.5));

        let rawCHLog = (amLog - 42) * chExp + chMult.log10();
        let chSoftPow = 0.72;
        if (this.hasSeg('seg5')) chSoftPow += 0.08;
        if (this.hasSeg('seg7')) chSoftPow += 0.08;
        if (rawCHLog > 35) {
          rawCHLog = 35 + Math.pow(rawCHLog - 35, Math.min(0.90, chSoftPow));
        }
        chGain = BN.pow10(rawCHLog).floor();
      }

      // Tachyon Flux Rate (Polynomial in log10(Q) for controlled multi-hour Era IV growth)
      let fluxRate = BN.from(0);
      const fluxUnlocked = this.hasEpoch('ec3');
      if (fluxUnlocked && qLog > 200) {
        let fMult = BN.from(1);
        if (this.hasEpoch('ec4')) fMult = fMult.mul(15);
        if (this.hasSeg('seg4')) fMult = fMult.mul(1e3);
        if (st.repCh3 > 0) fMult = fMult.mul(BN.pow10(st.repCh3 * Math.log10(1.5)));

        const baseFlux = BN.from(Math.pow(Math.max(1, qLog / 200), 2.5)).mul(fMult);
        if (isDilated) {
          fluxRate = baseFlux;
        } else {
          let passiveRatio = 0;
          if (this.hasMilestone('cm9')) passiveRatio += 0.10;
          if (this.hasCT('ct3')) passiveRatio += 0.25;
          fluxRate = baseFlux.mul(passiveRatio);
        }
      }

      // Omega Synthesis Energy Rate (Era V -> VI, log-bounded for ~95-100h total journey)
      let omegaRate = BN.from(0);
      if (this.hasEpoch('ex2')) {
        const chLog = Math.max(0, st.chronons.add(1).log10());
        const segBoost = 1 + this.segCount() * 0.45;
        const qTerm = 1 + Math.log10(1 + Math.max(0, qLog));
        const amTerm = 1 + Math.log10(1 + Math.max(0, amLog));
        const chTerm = 1 + Math.log10(1 + chLog);
        omegaRate = BN.from(qTerm * amTerm * chTerm * segBoost * 0.039);
      }

      // Warp Overclock Stats
      let warpMult = 4;
      if (this.hasEpoch('ec1')) warpMult = 6;
      if (this.hasEpoch('ex3')) warpMult = 12;
      if (this.hasSeg('seg5')) warpMult = 16;

      let warpCap = 7200; // 2h
      if (this.hasEpoch('ec1')) warpCap = 21600; // 6h
      if (this.hasMilestone('cm8')) warpCap += 14400; // 10h
      if (this.hasSeg('seg5')) warpCap += 14400; // 14h

      const warpChargeRate = this.hasEpoch('ec2') ? 2.0 : 1.0;

      // Era & Victory Progress %
      const era = this.computeCurrentEra();
      const victoryProgress = this.computeVictoryProgress();

      this.derived = {
        overdriveMult,
        overdriveCap,
        accelMult,
        qExp,
        fluxExpBonus,
        isDilated,
        tierMults,
        tierRates,
        qRate: softcappedQRate,
        rawQRate,
        impStart,
        impPow,
        amGain,
        chGain,
        fluxRate,
        omegaRate,
        warpMult,
        warpCap,
        warpChargeRate,
        era,
        victoryProgress,
      };
      return this.derived;
    }

    computeCurrentEra() {
      const st = this.state;
      const segs = this.segCount();
      if (segs >= 8 || st.peakQuanta.log10() >= 95000) return 6;
      if (this.hasEpoch('ex2') || segs > 0 || st.peakQuanta.log10() >= 5000) return 5;
      if (this.hasEpoch('ec3') || st.tachyonFlux.gt(0) || st.peakQuanta.log10() >= 1000) return 4;
      if (st.timeFolds > 0 || st.peakChronons.gt(0)) return 3;
      if (st.collapses > 0 || st.peakAntimatter.gt(0)) return 2;
      return 1;
    }

    computeVictoryProgress() {
      // Smooth logarithmic progress across all 4 Omega pillars (0..100%)
      const st = this.state;
      const qProg = Math.min(1, Math.max(0, st.peakQuanta.add(1).log10() / 100000));
      const amProg = Math.min(1, Math.max(0, st.peakAntimatter.add(1).log10() / 1500));
      const chProg = Math.min(1, Math.max(0, st.peakChronons.add(1).log10() / 120));
      const segProg = this.segCount() / 8;
      // Weight early progression perceptibly too so players see steady progress from minute 1
      const earlyLog = Math.min(1, st.peakQuanta.add(1).log10() / 308) * 0.05;
      const main = (qProg * 0.35 + amProg * 0.25 + chProg * 0.20 + segProg * 0.20);
      return Math.min(100, Math.max(earlyLog * 100, main * 100));
    }

    // ---------- Main Simulation Step ----------
    step(realDt) {
      if (realDt <= 0) return;
      const st = this.state;
      const d = this.computeDerived();

      st.totalRealTime += realDt;

      // Warp Overclock charge & drain
      let simMult = 1.0;
      if (st.warpActive && st.warpCharge > 0) {
        const drain = realDt;
        if (st.warpCharge >= drain) {
          st.warpCharge -= drain;
          simMult = d.warpMult;
        } else {
          const frac = st.warpCharge / drain;
          simMult = 1 + (d.warpMult - 1) * frac;
          st.warpCharge = 0;
          st.warpActive = false;
        }
      } else {
        st.warpCharge = Math.min(d.warpCap, st.warpCharge + realDt * d.warpChargeRate);
      }

      const simDt = realDt * simMult;
      st.totalSimTime += simDt;
      st.collapseTime += simDt;
      st.foldTime += simDt;

      // Decay Overdrive heat
      if (!this.hasQC('qc5') && st.overdriveHeat > 0) {
        const decayRate = this.hasAM('am3') ? 0.033 : 0.066;
        st.overdriveHeat = Math.max(0, st.overdriveHeat - decayRate * realDt);
      }

      // Generate Quanta & Tier Cascade
      let qGain = d.qRate.mul(simDt);
      st.quanta = st.quanta.add(qGain);
      st.totalQuanta = st.totalQuanta.add(qGain);

      // Classical Horizon Cap before am14
      const cap1e308 = this.BN.pow10(308);
      if (!this.hasAM('am14') && st.quanta.gt(cap1e308)) {
        st.quanta = cap1e308;
      }
      if (st.quanta.gt(st.peakQuanta)) st.peakQuanta = st.quanta.clone();

      for (let i = 0; i < 7; i++) {
        const produced = d.tierRates[i + 1].mul(simDt);
        if (produced.gt(0)) {
          st.tiers[i].amount = st.tiers[i].amount.add(produced);
        }
      }

      // Passive Antimatter
      let amPassiveRate = 0;
      if (this.hasAM('am13')) amPassiveRate = 0.02;
      if (this.hasEpoch('eb2')) amPassiveRate = 1.0;
      if (amPassiveRate > 0 && d.amGain.gt(0)) {
        const pAM = d.amGain.mul(amPassiveRate * simDt);
        st.antimatter = st.antimatter.add(pAM);
        st.totalAntimatter = st.totalAntimatter.add(pAM);
        if (st.antimatter.gt(st.peakAntimatter)) st.peakAntimatter = st.antimatter.clone();
      }

      // Passive Chronons
      let chPassiveRate = 0;
      if (this.hasMilestone('cm6')) chPassiveRate = 0.05;
      if (this.hasMilestone('cm10')) chPassiveRate = 0.50;
      if (chPassiveRate > 0 && d.chGain.gt(0)) {
        const pCH = d.chGain.mul(chPassiveRate * simDt);
        st.chronons = st.chronons.add(pCH);
        st.totalChronons = st.totalChronons.add(pCH);
        if (st.chronons.gt(st.peakChronons)) st.peakChronons = st.chronons.clone();
      }

      // Tachyon Flux
      if (d.fluxRate.gt(0)) {
        st.tachyonFlux = st.tachyonFlux.add(d.fluxRate.mul(simDt));
      }

      // Omega Synthesis Energy
      if (d.omegaRate.gt(0)) {
        st.omegaEnergy = st.omegaEnergy.add(d.omegaRate.mul(simDt));
      }

      // Check Milestones
      this.checkMilestones();

      // Check Active Challenge Goal
      this.checkChallengeCompletion();

      // Run Automation
      this.autoTickAcc += realDt;
      const autoInterval = this.hasMilestone('cm2') ? 0.05 : 0.35;
      if (this.autoTickAcc >= autoInterval) {
        this.autoTickAcc = 0;
        this.runAutomation();
      }

      // Sample telemetry chart every 5s of real time
      if (st.totalRealTime - this.lastSampleTime >= 5 || this.historySamples.length === 0) {
        this.lastSampleTime = st.totalRealTime;
        this.historySamples.push({
          t: st.totalRealTime,
          logQ: Math.max(0, st.quanta.add(1).log10()),
          logAM: Math.max(0, st.antimatter.add(1).log10()),
          logCH: Math.max(0, st.chronons.add(1).log10()),
        });
        if (this.historySamples.length > 120) this.historySamples.shift();
      }

      st.lastTickAt = Date.now();
    }

    runAutomation() {
      const st = this.state;
      // Tier Autobuyers
      const maxUnlockedTier = this.hasAM('am10') ? 7 : this.hasAM('am9') ? 5 : this.hasAM('am5') ? 1 : -1;
      for (let i = maxUnlockedTier; i >= 0; i--) {
        if (st.auto.tiers[i]) {
          this.buyTier(i, this.hasMilestone('cm2') ? 'max' : 'one', true);
        }
      }
      if (this.hasAM('am5') && st.auto.accel) {
        this.buyAccel(this.hasMilestone('cm2') ? 'max' : 'one', true);
      }

      // Auto-Matrix (AM Upgrades)
      if (this.hasMilestone('cm4')) {
        for (const u of this.data.AM_UPGRADES) {
          if (!st.amUpgrades[u.id] && st.antimatter.gte(this.BN.from(u.cost))) {
            this.buyAMUpgrade(u.id, true);
          }
        }
      }

      // Auto-Sinks
      if (this.hasMilestone('cm7') && st.auto.sinksEnabled) {
        this.buyRepeatableMax('repAm1', true);
        this.buyRepeatableMax('repAm2', true);
        this.buyRepeatableMax('repCh1', true);
        this.buyRepeatableMax('repCh2', true);
        this.buyRepeatableMax('repCh3', true);
      }

      // Auto-Collapse
      if (this.hasAM('am18') && st.auto.collapseEnabled && !st.activeChallenge) {
        const thresh = this.BN.from(st.auto.collapseThreshold || '1e6');
        if (this.derived.amGain.gte(thresh) && st.collapseTime >= (this.hasQC('qc3') ? 0.5 : 1.5)) {
          this.triggerCollapse(true);
        }
      }

      // Auto-Time-Fold
      if (this.hasMilestone('cm5') && st.auto.foldEnabled && !st.activeChallenge) {
        const thresh = this.BN.from(st.auto.foldThreshold || '1e4');
        if (this.derived.chGain.gte(thresh) && st.foldTime >= 2.0) {
          this.triggerTimeFold(true);
        }
      }
    }

    checkMilestones() {
      const st = this.state;
      for (const m of this.data.CHRONON_MILESTONES) {
        if (st.milestones[m.id]) continue;
        if (m.type === 'folds' && st.timeFolds >= m.target) {
          st.milestones[m.id] = true;
          this.emit('milestone', m);
        } else if (m.type === 'ch' && st.totalChronons.gte(this.BN.from(m.target))) {
          st.milestones[m.id] = true;
          this.emit('milestone', m);
        }
      }
    }

    // ---------- Manual Surge & Prestiges ----------
    manualSurge() {
      const st = this.state;
      if (st.activeChallenge === 'qc5') return this.BN.from(0);
      const d = this.computeDerived();
      st.manualClicks += 1;
      st.overdriveHeat = Math.min(1, st.overdriveHeat + 0.16);
      const burst = this.BN.max(1, d.qRate.mul(0.15));
      st.quanta = st.quanta.add(burst);
      st.totalQuanta = st.totalQuanta.add(burst);
      if (st.quanta.gt(st.peakQuanta)) st.peakQuanta = st.quanta.clone();
      if (this.audio) this.audio.playSurge(st.overdriveHeat);
      return burst;
    }

    triggerCollapse(silent = false) {
      const d = this.computeDerived();
      const st = this.state;
      if (d.amGain.lt(1) && !st.activeChallenge) return false;

      // If in Quantum Challenge, check completion
      if (st.activeChallenge && st.activeChallenge.startsWith('qc')) {
        const qc = this.data.QUANTUM_CHALLENGES.find((c) => c.id === st.activeChallenge);
        if (qc && st.quanta.gte(this.BN.from(qc.goal))) {
          st.qcCompleted[qc.id] = true;
          st.activeChallenge = null;
          this.emit('challengeComplete', qc);
        } else {
          return false;
        }
      }

      if (d.amGain.gte(1)) {
        st.antimatter = st.antimatter.add(d.amGain);
        st.totalAntimatter = st.totalAntimatter.add(d.amGain);
        if (st.antimatter.gt(st.peakAntimatter)) st.peakAntimatter = st.antimatter.clone();
        st.collapses += 1;
      }

      // Reset Quanta & Reactor Tiers
      let startQ = this.BN.from(10);
      if (this.hasAM('am1')) startQ = this.BN.from('1e4');
      if (this.hasAM('am10')) startQ = this.BN.from('1e8');
      if (this.hasMilestone('cm1')) startQ = this.BN.from('1e12');

      st.quanta = startQ;
      st.collapseTime = 0;
      st.accelerator = 0;
      for (let i = 0; i < 8; i++) {
        st.tiers[i] = { amount: this.BN.from(0), bought: 0 };
      }

      if (!silent && this.audio) this.audio.playCollapse();
      this.emit('collapse', { gain: d.amGain });
      return true;
    }

    triggerTimeFold(silent = false) {
      const d = this.computeDerived();
      const st = this.state;
      if (d.chGain.lt(1)) return false;

      st.chronons = st.chronons.add(d.chGain);
      st.totalChronons = st.totalChronons.add(d.chGain);
      if (st.chronons.gt(st.peakChronons)) st.peakChronons = st.chronons.clone();
      st.timeFolds += 1;

      this.checkMilestones();

      // Reset Antimatter & Quanta unless preserved by upgrades/milestones
      let startAM = this.BN.from(0);
      if (this.hasEpoch('eb1')) startAM = this.BN.from('1e12');
      if (this.hasMilestone('cm5')) startAM = this.BN.max(startAM, this.BN.from('1e20'));
      st.antimatter = startAM;
      st.collapses = 0;
      st.repAm1 = 0;
      st.repAm2 = 0;

      if (!this.hasEpoch('eb1')) {
        const keepRow1 = this.hasMilestone('cm1');
        const nextAM = {};
        if (keepRow1) {
          for (const u of this.data.AM_UPGRADES) {
            if (u.row === 1 && st.amUpgrades[u.id]) nextAM[u.id] = true;
          }
        }
        st.amUpgrades = nextAM;
      }

      if (!this.hasEpoch('e0') && !this.hasMilestone('cm3')) {
        st.qcCompleted = {};
      }

      let startQ = this.BN.from(10);
      if (this.hasAM('am1')) startQ = this.BN.from('1e4');
      if (this.hasAM('am10')) startQ = this.BN.from('1e8');
      if (this.hasMilestone('cm1')) startQ = this.BN.from('1e12');

      st.quanta = startQ;
      st.collapseTime = 0;
      st.foldTime = 0;
      st.accelerator = 0;
      for (let i = 0; i < 8; i++) {
        st.tiers[i] = { amount: this.BN.from(0), bought: 0 };
      }

      if (!silent && this.audio) this.audio.playTimeFold();
      this.emit('timeFold', { gain: d.chGain });
      return true;
    }

    // ---------- Upgrades, Epoch Tree, Repeatables, Trials, Omega ----------
    buyAMUpgrade(id, silent = false) {
      const st = this.state;
      if (st.amUpgrades[id]) return false;
      const upg = this.data.AM_UPGRADES.find((u) => u.id === id);
      if (!upg) return false;
      const cost = this.BN.from(upg.cost);
      if (st.antimatter.lt(cost)) return false;
      st.antimatter = st.antimatter.subClamp(cost);
      st.amUpgrades[id] = true;
      if (!silent && this.audio) this.audio.playUpgrade();
      return true;
    }

    buyEpochNode(id) {
      const st = this.state;
      if (st.epochNodes[id]) return false;
      const node = this.data.EPOCH_TREE.find((n) => n.id === id);
      if (!node) return false;
      for (const req of node.req) {
        if (!st.epochNodes[req]) return false;
      }
      const cost = this.BN.from(node.cost);
      if (st.chronons.lt(cost)) return false;
      st.chronons = st.chronons.subClamp(cost);
      st.epochNodes[id] = true;
      if (this.audio) this.audio.playUpgrade();
      return true;
    }

    getRepeatableCost(key) {
      const BN = this.BN;
      const lv = this.state[key] || 0;
      if (key === 'repAm1') return BN.from('1e4').mul(BN.pow10(lv * 2));
      if (key === 'repAm2') return BN.from('1e6').mul(BN.pow10(lv * 4));
      if (key === 'repCh1') return BN.from('10').mul(BN.pow10(lv * Math.log10(15)));
      if (key === 'repCh2') return BN.from('1e3').mul(BN.pow10(lv * Math.log10(50)));
      if (key === 'repCh3') return BN.from('1e6').mul(BN.pow10(lv * 2));
      return BN.from('1e300');
    }

    buyRepeatable(key, silent = false) {
      const st = this.state;
      const cost = this.getRepeatableCost(key);
      const isAM = key.startsWith('repAm');
      if (isAM) {
        if (st.antimatter.lt(cost)) return false;
        st.antimatter = st.antimatter.subClamp(cost);
      } else {
        if (st.chronons.lt(cost)) return false;
        st.chronons = st.chronons.subClamp(cost);
      }
      st[key] += 1;
      if (!silent && this.audio) this.audio.playBuy(3);
      return true;
    }

    buyRepeatableMax(key, silent = false) {
      const st = this.state;
      const isAM = key.startsWith('repAm');
      const cur = isAM ? st.antimatter : st.chronons;
      const c0 = this.getRepeatableCost(key);
      if (cur.lt(c0)) return 0;

      const stepLog = key === 'repAm1' ? 2 : key === 'repAm2' ? 4 : key === 'repCh1' ? Math.log10(15) : key === 'repCh2' ? Math.log10(50) : 2;
      let k = Math.floor((cur.log10() - c0.log10()) / stepLog) + 1;
      k = Math.max(1, Math.min(k, 1e6));
      const costAt = (n) => c0.mul(this.BN.pow10((n - 1) * stepLog));
      while (k > 0 && cur.lt(costAt(k))) k--;
      if (k <= 0) return 0;

      const spent = costAt(k);
      if (isAM) st.antimatter = st.antimatter.subClamp(spent);
      else st.chronons = st.chronons.subClamp(spent);
      st[key] += k;
      if (!silent && this.audio) this.audio.playBuy(3);
      return k;
    }

    enterChallenge(id) {
      const st = this.state;
      if (st.activeChallenge === id) {
        // Exit challenge cleanly
        st.activeChallenge = null;
        this._resetRunForChallenge();
        return;
      }
      st.activeChallenge = id;
      this._resetRunForChallenge();
    }

    _resetRunForChallenge() {
      const st = this.state;
      let startQ = this.BN.from(10);
      if (this.hasAM('am1')) startQ = this.BN.from('1e4');
      if (this.hasAM('am10')) startQ = this.BN.from('1e8');
      if (this.hasMilestone('cm1')) startQ = this.BN.from('1e12');
      if (st.activeChallenge === 'qc5') startQ = this.BN.max(startQ, this.BN.from('1e6'));

      st.quanta = startQ;
      st.collapseTime = 0;
      st.accelerator = 0;
      for (let i = 0; i < 8; i++) {
        st.tiers[i] = { amount: this.BN.from(0), bought: 0 };
      }
      if (st.activeChallenge && st.activeChallenge.startsWith('ct')) {
        st.antimatter = this.BN.from(0);
        st.collapses = 0;
        st.foldTime = 0;
      }
    }

    checkChallengeCompletion() {
      const st = this.state;
      if (!st.activeChallenge) return;
      if (st.activeChallenge.startsWith('ct')) {
        const ct = this.data.CHRONO_TRIALS.find((c) => c.id === st.activeChallenge);
        if (ct && st.antimatter.gte(this.BN.from(ct.goalAM))) {
          st.ctCompleted[ct.id] = true;
          st.activeChallenge = null;
          if (this.audio) this.audio.playTimeFold();
          this.emit('challengeComplete', ct);
        }
      }
    }

    toggleDilation() {
      if (!this.hasEpoch('ec3')) return false;
      this.state.dilated = !this.state.dilated;
      this.state.quanta = this.BN.from(10);
      this.state.collapseTime = 0;
      this.state.accelerator = 0;
      for (let i = 0; i < 8; i++) {
        this.state.tiers[i] = { amount: this.BN.from(0), bought: 0 };
      }
      return true;
    }

    forgeOmegaSegment(id) {
      const st = this.state;
      if (st.omegaSegments[id]) return false;
      if (!this.hasEpoch('ex2')) return false;
      const seg = this.data.OMEGA_SEGMENTS.find((s) => s.id === id);
      if (!seg) return false;

      const costScale = this.hasMilestone('cm11') ? 0.5 : 1.0;
      const costCH = this.BN.from(seg.costCH).mul(costScale);
      const costOmega = this.BN.from(seg.costOmega || 0).mul(costScale);

      if (
        st.quanta.lt(this.BN.from(seg.reqQ)) ||
        st.antimatter.lt(this.BN.from(seg.reqAM)) ||
        st.chronons.lt(this.BN.from(seg.reqCH)) ||
        st.chronons.lt(costCH) ||
        st.omegaEnergy.lt(costOmega)
      ) {
        return false;
      }

      st.chronons = st.chronons.subClamp(costCH);
      st.omegaEnergy = st.omegaEnergy.subClamp(costOmega);
      st.omegaSegments[id] = true;
      if (this.audio) this.audio.playTimeFold();
      this.emit('omegaSegment', seg);
      return true;
    }

    canIgniteOmega() {
      const st = this.state;
      const g = this.data.VICTORY_GOAL;
      return (
        this.segCount() >= g.segments &&
        st.quanta.gte(this.BN.from(g.quanta)) &&
        st.antimatter.gte(this.BN.from(g.antimatter)) &&
        st.chronons.gte(this.BN.from(g.chronons))
      );
    }

    igniteOmega() {
      if (!this.canIgniteOmega()) return false;
      const st = this.state;
      if (!st.victoryAchieved) {
        st.victoryAchieved = true;
        st.victoryTime = st.totalRealTime;
      }
      if (this.audio) this.audio.playOmega();
      this.emit('victory', { time: st.victoryTime });
      return true;
    }

    // ---------- Offline Progress & Persistence ----------
    applyOfflineProgress(elapsedSeconds) {
      // Cap single offline stretch at 48 hours; simulate in up to 120 macro-chunks
      const capped = Math.min(48 * 3600, Math.max(0, elapsedSeconds));
      if (capped < 10) return null;

      const eff = this.hasEpoch('ec2') ? 1.0 : 0.75;
      const effectiveSec = capped * eff;
      const beforeQ = this.state.quanta.clone();
      const beforeAM = this.state.antimatter.clone();
      const beforeCH = this.state.chronons.clone();

      const steps = Math.min(120, Math.max(10, Math.floor(effectiveSec / 60)));
      const chunk = effectiveSec / steps;
      for (let i = 0; i < steps; i++) {
        this.step(chunk);
      }

      return {
        realElapsed: capped,
        effectiveSec,
        efficiency: eff,
        dQ: this.state.quanta.subClamp(beforeQ),
        dAM: this.state.antimatter.subClamp(beforeAM),
        dCH: this.state.chronons.subClamp(beforeCH),
      };
    }

    exportSave() {
      const raw = JSON.stringify(this.serialize());
      return btoa(unescape(encodeURIComponent(raw)));
    }

    importSave(b64) {
      try {
        const json = decodeURIComponent(escape(atob(b64.trim())));
        const data = JSON.parse(json);
        this.deserialize(data);
        this.saveToStorage();
        return true;
      } catch (e) {
        return false;
      }
    }

    serialize() {
      const st = this.state;
      return {
        ...st,
        quanta: st.quanta.toJSON(),
        peakQuanta: st.peakQuanta.toJSON(),
        totalQuanta: st.totalQuanta.toJSON(),
        antimatter: st.antimatter.toJSON(),
        peakAntimatter: st.peakAntimatter.toJSON(),
        totalAntimatter: st.totalAntimatter.toJSON(),
        chronons: st.chronons.toJSON(),
        peakChronons: st.peakChronons.toJSON(),
        totalChronons: st.totalChronons.toJSON(),
        tachyonFlux: st.tachyonFlux.toJSON(),
        omegaEnergy: st.omegaEnergy.toJSON(),
        tiers: st.tiers.map((t) => ({ amount: t.amount.toJSON(), bought: t.bought })),
      };
    }

    deserialize(obj) {
      const def = this.createDefaultState();
      const BN = this.BN;
      const st = Object.assign(def, obj);
      st.quanta = BN.fromJSON(obj.quanta);
      st.peakQuanta = BN.fromJSON(obj.peakQuanta);
      st.totalQuanta = BN.fromJSON(obj.totalQuanta);
      st.antimatter = BN.fromJSON(obj.antimatter);
      st.peakAntimatter = BN.fromJSON(obj.peakAntimatter);
      st.totalAntimatter = BN.fromJSON(obj.totalAntimatter);
      st.chronons = BN.fromJSON(obj.chronons);
      st.peakChronons = BN.fromJSON(obj.peakChronons);
      st.totalChronons = BN.fromJSON(obj.totalChronons);
      st.tachyonFlux = BN.fromJSON(obj.tachyonFlux);
      st.omegaEnergy = BN.fromJSON(obj.omegaEnergy);
      if (Array.isArray(obj.tiers)) {
        st.tiers = obj.tiers.map((t) => ({
          amount: BN.fromJSON(t.amount),
          bought: t.bought || 0,
        }));
      }
      st.auto = Object.assign(def.auto, obj.auto || {});
      this.state = st;
      if (this.audio) this.audio.setEnabled(st.soundEnabled);
    }

    saveToStorage() {
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.serialize()));
      } catch (_) {}
    }

    loadFromStorage() {
      if (typeof localStorage === 'undefined') return null;
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        this.deserialize(parsed);
        const now = Date.now();
        const elapsed = (now - (this.state.lastTickAt || now)) / 1000;
        this.state.lastTickAt = now;
        return this.applyOfflineProgress(elapsed);
      } catch (_) {
        return null;
      }
    }

    hardReset() {
      this.state = this.createDefaultState();
      this.historySamples = [];
      this.saveToStorage();
      this.computeDerived();
    }
  }

  global.GameEngine = GameEngine;
})(window || globalThis);
