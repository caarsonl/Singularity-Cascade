/**
 * Singularity Cascade — UI Renderer, Canvas Reactor Visualizer & Input Controller
 */
(function (global) {
  'use strict';

  const NOTATIONS = ['scientific', 'engineering', 'standard', 'logarithm'];
  const NOTATION_LABELS = {
    scientific: 'SCI',
    engineering: 'ENG',
    standard: 'STD',
    logarithm: 'LOG',
  };

  function fmtDuration(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }

  function fmtShortDuration(sec) {
    if (sec < 60) return `${Math.floor(sec)}s`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m`;
    return `${(sec / 3600).toFixed(1)}h`;
  }

  class GameUI {
    constructor() {
      this.audio = new global.SoundEngine();
      this.engine = new global.GameEngine(this.audio);
      this.data = global.GAME_DATA;
      this.BN = global.BN;

      this.activeTab = 'reactor';
      this.pulseWaves = []; // { r, alpha, color }
      this.particles = [];  // { x, y, vx, vy, life, maxLife, color, size }
      this.ambientMotes = []; // { ang, r, speed, color, size }
      this.coreAngle = 0;

      this.tierRefs = [];
      this.amCardRefs = {};
      this.repRefs = {};
      this.qcRefs = {};
      this.epochRefs = {};
      this.milestoneRefs = {};
      this.ctRefs = {};
      this.segRefs = {};
      this.eraRefs = {};

      this._initDOM();
      this._bindEvents();

      const offlineReport = this.engine.loadFromStorage();
      this.engine.computeDerived();
      this.render();

      if (offlineReport) {
        this.showOfflineModal(offlineReport);
      }

      this.lastFrame = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    _initDOM() {
      const $ = (id) => document.getElementById(id);
      this.el = {
        eraLabel: $('era-label'),
        playtimeLabel: $('playtime-label'),
        warpBtn: $('warp-btn'),
        warpStatus: $('warp-status'),
        notationBtn: $('notation-btn'),
        notationLabel: $('notation-label'),
        soundBtn: $('sound-btn'),
        soundLabel: $('sound-label'),
        guideBtn: $('guide-btn'),

        advisorBanner: $('advisor-banner'),
        advisorText: $('advisor-text'),
        advisorActionBtn: $('advisor-action-btn'),
        advisorGuideBtn: $('advisor-guide-btn'),
        advisorHideBtn: $('advisor-hide-btn'),

        guideModal: $('guide-modal'),
        guideCloseBtn: $('guide-close-btn'),
        guideOkBtn: $('guide-ok-btn'),
        guideToggleBannerBtn: $('guide-toggle-banner-btn'),

        qExpBadge: $('q-exp-badge'),
        qVal: $('q-val'),
        qRate: $('q-rate'),
        qSoftcapNote: $('q-softcap-note'),
        qPeakNote: $('q-peak-note'),

        amCollapses: $('am-collapses'),
        amVal: $('am-val'),
        amRate: $('am-rate'),
        collapseBtn: $('collapse-btn'),
        collapseGain: $('collapse-gain'),

        chFolds: $('ch-folds'),
        chVal: $('ch-val'),
        chRate: $('ch-rate'),
        foldBtn: $('fold-btn'),
        foldGain: $('fold-gain'),

        eraDesc: $('era-desc'),
        omegaPct: $('omega-pct'),
        omegaFill: $('omega-fill'),

        statusBanner: $('status-banner'),
        statusBannerText: $('status-banner-text'),
        statusBannerExit: $('status-banner-exit'),

        coreClickZone: $('core-click-zone'),
        reactorCanvas: $('reactor-canvas'),
        coreMilestoneLabel: $('core-milestone-label'),
        overdriveMult: $('overdrive-mult'),
        overdrivePct: $('overdrive-pct'),
        heatFill: $('heat-fill'),
        surgeBtn: $('surge-btn'),

        accelLevel: $('accel-level'),
        accelMult: $('accel-mult'),
        accelBuyOne: $('accel-buy-one'),
        accelCost: $('accel-cost'),
        accelBuyMax: $('accel-buy-max'),
        accelAutoBtn: $('accel-auto-btn'),

        bulkMultLabel: $('bulk-mult-label'),
        buyAllMaxBtn: $('buy-all-max-btn'),
        tiersList: $('tiers-list'),

        amUpgradesGrid: $('am-upgrades-grid'),
        amRepeatables: $('am-repeatables'),
        automationPanel: $('automation-panel'),
        qcUnlockNote: $('qc-unlock-note'),
        qcGrid: $('qc-grid'),

        epochRootWrap: $('epoch-root-wrap'),
        epochBranchesWrap: $('epoch-branches-wrap'),
        epochApexWrap: $('epoch-apex-wrap'),
        fluxBonusBadge: $('flux-bonus-badge'),
        fluxVal: $('flux-val'),
        fluxRate: $('flux-rate'),
        dilationBtn: $('dilation-btn'),
        chRepeatables: $('ch-repeatables'),
        milestonesCount: $('milestones-count'),
        milestonesList: $('milestones-list'),
        ctGrid: $('ct-grid'),

        omegaEnergyVal: $('omega-energy-val'),
        omegaEnergyRate: $('omega-energy-rate'),
        omegaSegCount: $('omega-seg-count'),
        omegaIgniteBtn: $('omega-ignite-btn'),
        omegaSegmentsGrid: $('omega-segments-grid'),
        eraRoadmapGrid: $('era-roadmap-grid'),

        telemetryCanvas: $('telemetry-canvas'),
        statsDiagnostics: $('stats-diagnostics'),
        saveNowBtn: $('save-now-btn'),
        exportBtn: $('export-btn'),
        importBtn: $('import-btn'),
        hardResetBtn: $('hard-reset-btn'),
        saveBox: $('save-box'),

        offlineModal: $('offline-modal'),
        offlineBody: $('offline-body'),
        offlineCloseBtn: $('offline-close-btn'),
        victoryModal: $('victory-modal'),
        victoryStats: $('victory-stats'),
        victoryCloseBtn: $('victory-close-btn'),
        resetModal: $('reset-modal'),
        resetCancelBtn: $('reset-cancel-btn'),
        resetConfirmBtn: $('reset-confirm-btn'),
        toastStack: $('toast-stack'),
      };

      this._buildTiers();
      this._buildAMUpgrades();
      this._buildRepeatables();
      this._buildAutomationPanel();
      this._buildQCs();
      this._buildEpochTree();
      this._buildMilestones();
      this._buildCTs();
      this._buildOmegaSegments();
      this._buildEraRoadmap();
    }

    _buildTiers() {
      const frag = document.createDocumentFragment();
      this.tierRefs = [];
      for (const t of this.data.TIERS) {
        const row = document.createElement('div');
        row.className = 'tier-row';
        row.innerHTML = `
          <div class="tier-code">${t.code}</div>
          <div>
            <div class="tier-info-title">
              <span>${t.name}</span>
              <span class="tier-mult-pill mono" data-role="mult">×1.0</span>
            </div>
            <div class="tier-sub">${t.desc}</div>
          </div>
          <div class="tier-stats">
            <div class="tier-amt" data-role="amt">0 (0)</div>
            <div class="tier-rate" data-role="rate">+0 /s</div>
          </div>
          <div class="tier-actions">
            <button class="buy-btn" data-role="buy1">
              <span>Buy 1</span>
              <span class="mono" data-role="cost1">10</span>
            </button>
            <button class="buy-btn" data-role="buy10">
              <span>+10</span>
              <span class="mono" data-role="cost10">100</span>
            </button>
            <button class="buy-btn" data-role="buymax">
              <span>Max</span>
              <span class="mono">Bulk</span>
            </button>
            <button class="auto-toggle hidden" data-role="auto">Auto</button>
          </div>
        `;
        const multEl = row.querySelector('[data-role="mult"]');
        const amtEl = row.querySelector('[data-role="amt"]');
        const rateEl = row.querySelector('[data-role="rate"]');
        const buy1 = row.querySelector('[data-role="buy1"]');
        const cost1 = row.querySelector('[data-role="cost1"]');
        const buy10 = row.querySelector('[data-role="buy10"]');
        const cost10 = row.querySelector('[data-role="cost10"]');
        const buymax = row.querySelector('[data-role="buymax"]');
        const autoBtn = row.querySelector('[data-role="auto"]');

        buy1.addEventListener('click', () => this.engine.buyTier(t.id, 'one'));
        buy10.addEventListener('click', () => this.engine.buyTier(t.id, 'ten'));
        buymax.addEventListener('click', () => this.engine.buyTier(t.id, 'max'));
        autoBtn.addEventListener('click', () => {
          this.engine.state.auto.tiers[t.id] = !this.engine.state.auto.tiers[t.id];
        });

        frag.appendChild(row);
        this.tierRefs.push({ row, multEl, amtEl, rateEl, buy1, cost1, buy10, cost10, buymax, autoBtn });
      }
      this.el.tiersList.appendChild(frag);
    }

    _buildAMUpgrades() {
      const frag = document.createDocumentFragment();
      for (const u of this.data.AM_UPGRADES) {
        const btn = document.createElement('button');
        btn.className = 'upg-card am-card';
        btn.innerHTML = `
          <div>
            <div class="upg-title">${u.name}</div>
            <div class="upg-desc">${u.desc}</div>
          </div>
          <div class="upg-cost" data-role="cost">${u.cost} AM</div>
        `;
        btn.addEventListener('click', () => this.engine.buyAMUpgrade(u.id));
        frag.appendChild(btn);
        this.amCardRefs[u.id] = { btn, costEl: btn.querySelector('[data-role="cost"]'), def: u };
      }
      this.el.amUpgradesGrid.appendChild(frag);
    }

    _buildRepeatables() {
      const amReps = [
        { key: 'repAm1', name: 'Antimatter Amplifier', desc: '×10 to all Reactor Tiers per level.', unit: 'AM', cls: 'am-card' },
        { key: 'repAm2', name: 'Bulk Resonance', desc: '+0.25 to Bulk-10 multiplier per level.', unit: 'AM', cls: 'am-card' },
      ];
      const chReps = [
        { key: 'repCh1', name: 'Epoch Accelerator', desc: '×5 Quanta & ×2 Antimatter per level.', unit: 'CH', cls: 'ch-card' },
        { key: 'repCh2', name: 'Chronon Resonance', desc: '×1.5 Chronon gain per level.', unit: 'CH', cls: 'ch-card' },
        { key: 'repCh3', name: 'Tachyon Catalyst', desc: '×1.5 Tachyon Flux rate per level.', unit: 'CH', cls: 'ch-card' },
      ];

      const makeRep = (r, container) => {
        const btn = document.createElement('button');
        btn.className = `upg-card ${r.cls}`;
        btn.innerHTML = `
          <div>
            <div class="upg-title">${r.name} <span class="mono" data-role="lv">Lv 0</span></div>
            <div class="upg-desc">${r.desc}</div>
          </div>
          <div class="upg-cost" data-role="cost">0 ${r.unit}</div>
        `;
        btn.addEventListener('click', () => this.engine.buyRepeatable(r.key));
        container.appendChild(btn);
        this.repRefs[r.key] = {
          btn,
          lvEl: btn.querySelector('[data-role="lv"]'),
          costEl: btn.querySelector('[data-role="cost"]'),
          unit: r.unit,
        };
      };

      amReps.forEach((r) => makeRep(r, this.el.amRepeatables));
      chReps.forEach((r) => makeRep(r, this.el.chRepeatables));
    }

    _buildAutomationPanel() {
      const el = this.el.automationPanel;
      el.innerHTML = `
        <div class="accel-row">
          <div>
            <strong>Auto-Collapse</strong>
            <div class="tier-sub">Unlock via AM Upgrade "Auto-Collapse" (5e15 AM)</div>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <input id="auto-collapse-thresh" class="input-inline" value="1e6" title="Antimatter gain threshold" />
            <button id="auto-collapse-toggle" class="auto-toggle" disabled>OFF</button>
          </div>
        </div>
        <div class="accel-row">
          <div>
            <strong>Auto-Time-Fold</strong>
            <div class="tier-sub">Unlock via Chronon Milestone (15 Time-Folds)</div>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <input id="auto-fold-thresh" class="input-inline" value="1e4" title="Chronon gain threshold" />
            <button id="auto-fold-toggle" class="auto-toggle" disabled>OFF</button>
          </div>
        </div>
        <div class="accel-row">
          <div>
            <strong>Auto-Buy Repeatable Sinks</strong>
            <div class="tier-sub">Unlock via Chronon Milestone (1e6 Chronons)</div>
          </div>
          <button id="auto-sinks-toggle" class="auto-toggle" disabled>OFF</button>
        </div>
      `;

      const cIn = document.getElementById('auto-collapse-thresh');
      const cBtn = document.getElementById('auto-collapse-toggle');
      const fIn = document.getElementById('auto-fold-thresh');
      const fBtn = document.getElementById('auto-fold-toggle');
      const sBtn = document.getElementById('auto-sinks-toggle');

      cIn.addEventListener('change', () => { this.engine.state.auto.collapseThreshold = cIn.value; });
      cBtn.addEventListener('click', () => {
        this.engine.state.auto.collapseEnabled = !this.engine.state.auto.collapseEnabled;
      });
      fIn.addEventListener('change', () => { this.engine.state.auto.foldThreshold = fIn.value; });
      fBtn.addEventListener('click', () => {
        this.engine.state.auto.foldEnabled = !this.engine.state.auto.foldEnabled;
      });
      sBtn.addEventListener('click', () => {
        this.engine.state.auto.sinksEnabled = !this.engine.state.auto.sinksEnabled;
      });

      this.autoEl = { cIn, cBtn, fIn, fBtn, sBtn };
    }

    _buildQCs() {
      const frag = document.createDocumentFragment();
      for (const qc of this.data.QUANTUM_CHALLENGES) {
        const card = document.createElement('div');
        card.className = 'challenge-card';
        card.innerHTML = `
          <div>
            <div class="upg-title">${qc.name}</div>
            <div class="upg-desc" style="margin-top:4px;"><strong>Restriction:</strong> ${qc.condition}</div>
            <div class="upg-desc" style="margin-top:4px; color: var(--c-quanta);"><strong>Goal:</strong> ${qc.goal} Quanta</div>
            <div class="upg-desc" style="margin-top:4px; color: var(--c-success);"><strong>Reward:</strong> ${qc.reward}</div>
          </div>
          <button class="pill-btn" data-role="btn" style="justify-content:center;">Enter Challenge</button>
        `;
        const btn = card.querySelector('[data-role="btn"]');
        btn.addEventListener('click', () => this.engine.enterChallenge(qc.id));
        frag.appendChild(card);
        this.qcRefs[qc.id] = { card, btn, def: qc };
      }
      this.el.qcGrid.appendChild(frag);
    }

    _buildEpochTree() {
      const branches = {
        cascade: { title: 'Branch A: Cascade Acceleration', col: document.createElement('div') },
        antimatter: { title: 'Branch B: Antimatter Singularity', col: document.createElement('div') },
        dilation: { title: 'Branch C: Temporal Dilation', col: document.createElement('div') },
        triad: { title: 'Branch D: Triad Convergence', col: document.createElement('div') },
      };

      for (const k of Object.keys(branches)) {
        branches[k].col.className = 'epoch-col';
        branches[k].col.innerHTML = `<div class="branch-label">${branches[k].title}</div>`;
        this.el.epochBranchesWrap.appendChild(branches[k].col);
      }

      for (const node of this.data.EPOCH_TREE) {
        const btn = document.createElement('button');
        btn.className = 'upg-card ch-card';
        btn.innerHTML = `
          <div>
            <div class="upg-title">${node.name} <span class="tier-sub mono">[${node.id}]</span></div>
            <div class="upg-desc">${node.desc}</div>
          </div>
          <div class="upg-cost" data-role="cost">${node.cost} CH</div>
        `;
        btn.addEventListener('click', () => this.engine.buyEpochNode(node.id));
        this.epochRefs[node.id] = { btn, costEl: btn.querySelector('[data-role="cost"]'), def: node };

        if (node.branch === 'core') {
          this.el.epochRootWrap.appendChild(btn);
        } else if (node.branch === 'apex') {
          this.el.epochApexWrap.appendChild(btn);
        } else if (branches[node.branch]) {
          branches[node.branch].col.appendChild(btn);
        }
      }
    }

    _buildMilestones() {
      const frag = document.createDocumentFragment();
      for (const m of this.data.CHRONON_MILESTONES) {
        const div = document.createElement('div');
        div.className = 'tier-row';
        div.style.gridTemplateColumns = '1fr auto';
        div.style.padding = '8px 10px';
        const reqStr = m.type === 'folds' ? `${m.target} Folds` : `${m.target} CH`;
        div.innerHTML = `
          <div>
            <div class="upg-title">${m.name} <span class="tier-sub mono">(${reqStr})</span></div>
            <div class="tier-sub">${m.desc}</div>
          </div>
          <span class="tier-mult-pill mono" data-role="status">Locked</span>
        `;
        frag.appendChild(div);
        this.milestoneRefs[m.id] = { div, statusEl: div.querySelector('[data-role="status"]') };
      }
      this.el.milestonesList.appendChild(frag);
    }

    _buildCTs() {
      const frag = document.createDocumentFragment();
      for (const ct of this.data.CHRONO_TRIALS) {
        const card = document.createElement('div');
        card.className = 'challenge-card';
        card.innerHTML = `
          <div>
            <div class="upg-title">${ct.name}</div>
            <div class="upg-desc" style="margin-top:4px;"><strong>Constraint:</strong> ${ct.condition}</div>
            <div class="upg-desc" style="margin-top:4px; color: var(--c-am);"><strong>Goal:</strong> ${ct.goalAM} Antimatter</div>
            <div class="upg-desc" style="margin-top:4px; color: var(--c-success);"><strong>Reward:</strong> ${ct.reward}</div>
          </div>
          <button class="pill-btn" data-role="btn" style="justify-content:center;">Enter Trial</button>
        `;
        const btn = card.querySelector('[data-role="btn"]');
        btn.addEventListener('click', () => this.engine.enterChallenge(ct.id));
        frag.appendChild(card);
        this.ctRefs[ct.id] = { card, btn, def: ct };
      }
      this.el.ctGrid.appendChild(frag);
    }

    _buildOmegaSegments() {
      const frag = document.createDocumentFragment();
      for (const seg of this.data.OMEGA_SEGMENTS) {
        const card = document.createElement('div');
        card.className = 'challenge-card';
        card.innerHTML = `
          <div>
            <div class="upg-title">${seg.name}</div>
            <div class="upg-desc" style="margin-top:4px; color: var(--c-success);">${seg.bonus}</div>
            <div class="tier-sub mono" style="margin-top:6px;">
              Req: ${seg.reqQ} Q • ${seg.reqAM} AM • ${seg.reqCH} CH
            </div>
            <div class="tier-sub mono" data-role="cost">
              Cost: ${seg.costCH} CH + ${seg.costOmega} Ω-Energy
            </div>
          </div>
          <button class="pill-btn" data-role="btn" style="justify-content:center;">Forge Segment</button>
        `;
        const btn = card.querySelector('[data-role="btn"]');
        btn.addEventListener('click', () => this.engine.forgeOmegaSegment(seg.id));
        frag.appendChild(card);
        this.segRefs[seg.id] = { card, btn, costEl: card.querySelector('[data-role="cost"]'), def: seg };
      }
      this.el.omegaSegmentsGrid.appendChild(frag);
    }

    _buildEraRoadmap() {
      const frag = document.createDocumentFragment();
      for (const era of this.data.ERAS) {
        const card = document.createElement('div');
        card.className = 'challenge-card';
        card.innerHTML = `
          <div>
            <div class="upg-title">${era.name}</div>
            <div class="tier-sub mono" style="color: var(--c-ch); margin: 3px 0;">Pacing Window: ${era.timeHint}</div>
            <div class="upg-desc">${era.targetDesc}</div>
          </div>
          <span class="tier-mult-pill mono" data-role="badge" style="align-self:flex-start;">Upcoming</span>
        `;
        frag.appendChild(card);
        this.eraRefs[era.id] = { card, badge: card.querySelector('[data-role="badge"]') };
      }
      this.el.eraRoadmapGrid.appendChild(frag);
    }

    // ---------- Event Listeners ----------
    _bindEvents() {
      // Tabs
      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeTab = btn.dataset.tab;
          document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
          document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${this.activeTab}`));
        });
      });

      // Surge Core
      const doSurge = () => {
        this.engine.manualSurge();
        this.pulseWaves.push({ r: 16, alpha: 0.95, color: '#38bdf8' });
        this._spawnBurst(14, '#38bdf8', 1.0);
      };
      this.el.coreClickZone.addEventListener('click', doSurge);
      this.el.surgeBtn.addEventListener('click', doSurge);

      // Accelerator
      this.el.accelBuyOne.addEventListener('click', () => this.engine.buyAccel('one'));
      this.el.accelBuyMax.addEventListener('click', () => this.engine.buyAccel('max'));
      this.el.accelAutoBtn.addEventListener('click', () => {
        this.engine.state.auto.accel = !this.engine.state.auto.accel;
      });
      this.el.buyAllMaxBtn.addEventListener('click', () => {
        if (this.engine.buyAllMax() > 0) this._spawnBurst(10, '#38bdf8', 0.8);
      });

      // Prestiges
      this.el.collapseBtn.addEventListener('click', () => {
        if (this.engine.triggerCollapse()) {
          this.pulseWaves.push({ r: 10, alpha: 1.0, color: '#fb7144' });
          this._spawnBurst(28, '#fb7144', 1.5);
        }
      });
      this.el.foldBtn.addEventListener('click', () => {
        if (this.engine.triggerTimeFold()) {
          this.pulseWaves.push({ r: 10, alpha: 1.0, color: '#f5c542' });
          this._spawnBurst(36, '#f5c542', 1.8);
        }
      });

      // Top Controls
      this.el.warpBtn.addEventListener('click', () => {
        const st = this.engine.state;
        if (st.warpCharge < 1 && !st.warpActive) {
          this.toast('Warp Capacitor is empty. Let it charge over time!');
          return;
        }
        st.warpActive = !st.warpActive;
      });

      this.el.notationBtn.addEventListener('click', () => {
        const st = this.engine.state;
        const idx = NOTATIONS.indexOf(st.notation);
        st.notation = NOTATIONS[(idx + 1) % NOTATIONS.length];
      });

      this.el.soundBtn.addEventListener('click', () => {
        const st = this.engine.state;
        st.soundEnabled = !st.soundEnabled;
        this.audio.setEnabled(st.soundEnabled);
      });

      this.el.statusBannerExit.addEventListener('click', () => {
        const st = this.engine.state;
        if (st.activeChallenge) this.engine.enterChallenge(st.activeChallenge);
        else if (st.dilated) this.engine.toggleDilation();
      });

      this.el.dilationBtn.addEventListener('click', () => {
        this.engine.toggleDilation();
      });

      this.el.omegaIgniteBtn.addEventListener('click', () => {
        this.engine.igniteOmega();
      });

      // Save / Export / Import / Reset
      this.el.saveNowBtn.addEventListener('click', () => {
        this.engine.saveToStorage();
        this.toast('Game saved locally.');
      });
      this.el.exportBtn.addEventListener('click', () => {
        this.el.saveBox.value = this.engine.exportSave();
        this.el.saveBox.select();
        this.toast('Base64 save exported into text box.');
      });
      this.el.importBtn.addEventListener('click', () => {
        if (this.engine.importSave(this.el.saveBox.value)) {
          this.toast('Save imported successfully!');
        } else {
          this.toast('Invalid save string.');
        }
      });
      this.el.hardResetBtn.addEventListener('click', () => this.el.resetModal.classList.remove('hidden'));
      this.el.resetCancelBtn.addEventListener('click', () => this.el.resetModal.classList.add('hidden'));
      this.el.resetConfirmBtn.addEventListener('click', () => {
        this.engine.hardReset();
        this.el.resetModal.classList.add('hidden');
        this.toast('Reactor reset to Era I.');
      });

      this.el.offlineCloseBtn.addEventListener('click', () => this.el.offlineModal.classList.add('hidden'));
      this.el.victoryCloseBtn.addEventListener('click', () => this.el.victoryModal.classList.add('hidden'));

      const openGuide = () => {
        this.el.guideToggleBannerBtn.textContent = this.engine.state.tutorialHidden
          ? 'Show Live Next-Step Banner'
          : 'Hide Live Next-Step Banner';
        this.el.guideModal.classList.remove('hidden');
      };
      const closeGuide = () => this.el.guideModal.classList.add('hidden');
      this.el.guideBtn.addEventListener('click', openGuide);
      this.el.advisorGuideBtn.addEventListener('click', openGuide);
      this.el.guideCloseBtn.addEventListener('click', closeGuide);
      this.el.guideOkBtn.addEventListener('click', closeGuide);

      this.el.advisorHideBtn.addEventListener('click', () => {
        this.engine.state.tutorialHidden = true;
        this.toast('Live hints hidden. Re-enable anytime in 📖 Guide.');
      });
      this.el.guideToggleBannerBtn.addEventListener('click', () => {
        this.engine.state.tutorialHidden = !this.engine.state.tutorialHidden;
        this.el.guideToggleBannerBtn.textContent = this.engine.state.tutorialHidden
          ? 'Show Live Next-Step Banner'
          : 'Hide Live Next-Step Banner';
      });

      this.el.advisorActionBtn.addEventListener('click', () => {
        const hint = this._computeAdvisorHint();
        if (hint && hint.action) hint.action();
      });

      // Hotkeys
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) return;
        if (e.code === 'Space') {
          e.preventDefault();
          doSurge();
        } else if (e.key === 'm' || e.key === 'M') {
          this.engine.buyAllMax();
        } else if (e.key === 'c' || e.key === 'C') {
          this.engine.triggerCollapse();
        } else if (e.key === 't' || e.key === 'T') {
          this.engine.triggerTimeFold();
        }
      });

      // Engine Events
      this.engine.onEvent((type, payload) => {
        if (type === 'milestone') this.toast(`Milestone Unlocked: ${payload.name}!`);
        if (type === 'challengeComplete') this.toast(`Challenge Cleared: ${payload.name}!`);
        if (type === 'omegaSegment') this.toast(`Forged: ${payload.name}!`);
        if (type === 'victory') this.showVictoryModal(payload.time);
      });
    }

    toast(msg) {
      const div = document.createElement('div');
      div.className = 'toast';
      div.textContent = msg;
      this.el.toastStack.appendChild(div);
      setTimeout(() => div.remove(), 3200);
    }

    showOfflineModal(rep) {
      const n = this.engine.state.notation;
      this.el.offlineBody.innerHTML = `
        <div>You were away for <strong class="mono">${fmtDuration(rep.realElapsed)}</strong> (simulated at ${Math.round(rep.efficiency * 100)}% efficiency).</div>
        <div class="mono" style="background: var(--bg-elevated); padding: 10px; border-radius: 8px; display:flex; flex-direction:column; gap:4px;">
          <div style="color: var(--c-quanta);">+ ${rep.dQ.format(n)} Quanta</div>
          <div style="color: var(--c-am);">+ ${rep.dAM.format(n)} Antimatter</div>
          <div style="color: var(--c-ch);">+ ${rep.dCH.format(n)} Chronons</div>
        </div>
      `;
      this.el.offlineModal.classList.remove('hidden');
    }

    showVictoryModal(timeSec) {
      const st = this.engine.state;
      const n = st.notation;
      this.el.victoryStats.innerHTML = `
        <div>Real Time to Singularity: <strong>${fmtDuration(timeSec || st.totalRealTime)}</strong></div>
        <div>Peak Quanta: ${st.peakQuanta.format(n)}</div>
        <div>Peak Antimatter: ${st.peakAntimatter.format(n)}</div>
        <div>Peak Chronons: ${st.peakChronons.format(n)}</div>
        <div>Total Collapses: ${st.collapses} • Time-Folds: ${st.timeFolds}</div>
      `;
      this.el.victoryModal.classList.remove('hidden');
    }

    // ---------- Main Animation Loop ----------
    loop(now) {
      const dt = Math.min(0.25, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;

      this.engine.step(dt);
      this.engine.saveAcc += dt;
      if (this.engine.saveAcc >= 10) {
        this.engine.saveAcc = 0;
        this.engine.saveToStorage();
      }

      this.render(dt);
      requestAnimationFrame((t) => this.loop(t));
    }

    render(dt = 0.016) {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const n = st.notation;
      const BN = this.BN;

      // Header
      const eraObj = this.data.ERAS[d.era - 1] || this.data.ERAS[0];
      this.el.eraLabel.textContent = eraObj.name;
      this.el.playtimeLabel.textContent = fmtDuration(st.totalRealTime);
      this.el.eraDesc.textContent = eraObj.targetDesc;
      this.el.omegaPct.textContent = `${d.victoryProgress.toFixed(2)}%`;
      this.el.omegaFill.style.width = `${d.victoryProgress.toFixed(2)}%`;

      // Top buttons
      this.el.warpBtn.classList.toggle('warp-on', st.warpActive);
      this.el.warpStatus.textContent = st.warpActive
        ? `${d.warpMult}× (${fmtShortDuration(st.warpCharge)})`
        : `OFF (${fmtShortDuration(st.warpCharge)})`;
      this.el.notationLabel.textContent = NOTATION_LABELS[n] || 'SCI';
      this.el.soundBtn.classList.toggle('active', st.soundEnabled);
      this.el.soundLabel.textContent = st.soundEnabled ? '🔊 Audio ON' : '🔇 Audio OFF';

      // Currencies
      this.el.qExpBadge.textContent = `Exp ^${d.qExp.toFixed(3)}`;
      this.el.qVal.textContent = st.quanta.format(n);
      this.el.qRate.textContent = `+${d.qRate.format(n)} /s`;
      this.el.qPeakNote.textContent = `Peak: ${st.peakQuanta.format(n)}`;
      if (!eng.hasAM('am14')) {
        this.el.qSoftcapNote.textContent = st.quanta.gte(BN.pow10(308))
          ? 'AT CLASSICAL HORIZON (Buy AM14!)'
          : 'Classical Horizon: 1e308';
      } else {
        this.el.qSoftcapNote.textContent = d.rawQRate.log10() > d.impStart
          ? `Impedance Softcap @ 1e${d.impStart} (^${d.impPow.toFixed(2)})`
          : `Impedance Start: 1e${d.impStart}`;
      }

      this.el.amCollapses.textContent = `${st.collapses} Collapses`;
      this.el.amVal.textContent = st.antimatter.format(n);
      let amPassive = eng.hasEpoch('eb2') ? 1.0 : eng.hasAM('am13') ? 0.05 : 0;
      this.el.amRate.textContent = amPassive > 0 && d.amGain.gt(0)
        ? `+${d.amGain.mul(amPassive).format(n)} /s`
        : '+0 /s';

      if (st.activeChallenge && st.activeChallenge.startsWith('qc')) {
        const qc = this.data.QUANTUM_CHALLENGES.find((c) => c.id === st.activeChallenge);
        const ready = qc && st.quanta.gte(BN.from(qc.goal));
        this.el.collapseBtn.disabled = !ready;
        this.el.collapseBtn.classList.toggle('am-ready', !!ready);
        this.el.collapseGain.textContent = ready ? `Complete ${qc.id.toUpperCase()}!` : `Need ${qc.goal} Q`;
      } else {
        const ready = d.amGain.gte(1);
        this.el.collapseBtn.disabled = !ready;
        this.el.collapseBtn.classList.toggle('am-ready', ready);
        this.el.collapseGain.textContent = ready ? `+${d.amGain.format(n)} AM` : 'Need 1e18 Q';
      }

      this.el.chFolds.textContent = `${st.timeFolds} Time-Folds`;
      this.el.chVal.textContent = st.chronons.format(n);
      let chPassive = eng.hasMilestone('cm10') ? 0.50 : eng.hasMilestone('cm6') ? 0.05 : 0;
      this.el.chRate.textContent = chPassive > 0 && d.chGain.gt(0)
        ? `+${d.chGain.mul(chPassive).format(n)} /s`
        : '+0 /s';
      const foldReady = d.chGain.gte(1);
      this.el.foldBtn.disabled = !foldReady;
      this.el.foldBtn.classList.toggle('ch-ready', foldReady);
      this.el.foldGain.textContent = foldReady ? `+${d.chGain.format(n)} CH` : 'Need 1e45 AM';

      // Live Stage Advisor Banner
      if (st.tutorialHidden) {
        this.el.advisorBanner.classList.add('hidden');
      } else {
        this.el.advisorBanner.classList.remove('hidden');
        const hint = this._computeAdvisorHint();
        this.el.advisorText.innerHTML = hint.text;
        if (hint.btnLabel) {
          this.el.advisorActionBtn.classList.remove('hidden');
          this.el.advisorActionBtn.textContent = hint.btnLabel;
        } else {
          this.el.advisorActionBtn.classList.add('hidden');
        }
      }

      // Active Banner
      if (st.activeChallenge || st.dilated) {
        this.el.statusBanner.classList.remove('hidden');
        if (st.activeChallenge) {
          const allC = [...this.data.QUANTUM_CHALLENGES, ...this.data.CHRONO_TRIALS];
          const ch = allC.find((c) => c.id === st.activeChallenge);
          this.el.statusBannerText.innerHTML = `<strong>Active Challenge:</strong> ${ch ? ch.name : st.activeChallenge} — ${ch ? ch.condition : ''}`;
          this.el.statusBannerExit.textContent = 'Exit Challenge';
        } else {
          this.el.statusBannerText.innerHTML = `<strong>Time Dilation Active:</strong> Quanta Exponent penalized for Tachyon Flux harvesting.`;
          this.el.statusBannerExit.textContent = 'Exit Dilation';
        }
      } else {
        this.el.statusBanner.classList.add('hidden');
      }

      // Render Active Tab Details
      if (this.activeTab === 'reactor') {
        this._renderReactor(dt, n);
      } else if (this.activeTab === 'antimatter') {
        this._renderAntimatter(n);
      } else if (this.activeTab === 'chronons') {
        this._renderChronons(n);
      } else if (this.activeTab === 'omega') {
        this._renderOmega(n);
      } else if (this.activeTab === 'telemetry') {
        this._renderTelemetry(n);
      }
    }

    _switchTab(tabName) {
      this.activeTab = tabName;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
    }

    _computeAdvisorHint() {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const BN = this.BN;

      // Active Challenge hint
      if (st.activeChallenge) {
        if (st.activeChallenge.startsWith('qc')) {
          const qc = this.data.QUANTUM_CHALLENGES.find((c) => c.id === st.activeChallenge);
          if (qc && st.quanta.gte(BN.from(qc.goal))) {
            return {
              text: `Challenge goal reached! Click <strong>Complete ${qc.id.toUpperCase()}</strong> in the Antimatter card.`,
              btnLabel: `Complete ${qc.id.toUpperCase()}`,
              action: () => eng.triggerCollapse(),
            };
          }
          return {
            text: `Inside <strong>${qc ? qc.name : st.activeChallenge}</strong>: push to <code>${qc ? qc.goal : ''} Q</code> or exit if too slow.`,
          };
        }
        return {
          text: `Inside <strong>Chrono-Trial ${st.activeChallenge.toUpperCase()}</strong>: push Antimatter to reach the trial goal, or exit to farm more upgrades first.`,
        };
      }

      // Era I
      if (st.tiers[0].bought === 0 && st.collapses === 0) {
        return {
          text: `Click <strong>Pulse Reactor Core</strong> (or <code>Space</code>) and buy your first <strong>T1 Micro-Emitter</strong> (<code>10 Q</code>) to start earning Quanta/s.`,
        };
      }
      if (d.amGain.gte(1) && st.collapses === 0) {
        return {
          text: `You reached <code>1e18 Q</code>! Tap <strong>Trigger Collapse</strong> in the orange Antimatter card to earn <strong>+${d.amGain.format(st.notation)} AM</strong> and enter Era II.`,
          btnLabel: 'Trigger Collapse',
          action: () => eng.triggerCollapse(),
        };
      }
      if (st.collapses === 0) {
        return {
          text: `Buy generators in <strong>groups of 10</strong> (<code>+10</code> / <code>Max</code>) for Bulk-10 multipliers, and buy <strong>Reactor Accelerator</strong> (<code>1,000 Q</code>) to reach <code>1e18 Q</code>.`,
        };
      }

      // Era II
      if (!eng.hasAM('am5')) {
        if (st.antimatter.gte(15)) {
          return {
            text: `Open <strong>◈ Antimatter Matrix</strong> and buy <strong>Auto-T1 &amp; T2</strong> (<code>15 AM</code>) + Row 1 upgrades to automate your runs!`,
            btnLabel: 'Open AM Matrix',
            action: () => this._switchTab('antimatter'),
          };
        }
        return {
          text: `Spend Antimatter in <strong>◈ Antimatter Matrix</strong> (Row 1) and Collapse whenever pending <code>+AM</code> doubles your current AM.`,
          btnLabel: 'Open AM Matrix',
          action: () => this._switchTab('antimatter'),
        };
      }

      if (!eng.hasAM('am14') && st.quanta.gte(BN.pow10(308))) {
        return {
          text: `You hit the <code>1e308 Q</code> Classical Horizon! Collapse for Antimatter and buy <strong>Break Classical Limit</strong> (<code>5e5 AM</code>) in Row 3.`,
          btnLabel: st.antimatter.gte(5e5) ? 'Open AM Matrix' : 'Trigger Collapse',
          action: () => (st.antimatter.gte(5e5) ? this._switchTab('antimatter') : eng.triggerCollapse()),
        };
      }

      if (!eng.hasAM('am14')) {
        return {
          text: `Keep upgrading the <strong>◈ Antimatter Matrix</strong> and collapsing until you buy <strong>Break Classical Limit</strong> (<code>5e5 AM</code>) to pass <code>1e308 Q</code>.`,
          btnLabel: 'Open AM Matrix',
          action: () => this._switchTab('antimatter'),
        };
      }

      if (eng.qcCount() < 6 && st.timeFolds === 0) {
        return {
          text: `Clear <strong>Quantum Challenges (QC1–QC6)</strong> in <strong>◈ Antimatter Matrix</strong> (${eng.qcCount()}/6 done). Each clear gives huge boosts toward <code>1e45 AM</code>!`,
          btnLabel: 'View Challenges',
          action: () => this._switchTab('antimatter'),
        };
      }

      if (d.chGain.gte(1) && st.timeFolds === 0) {
        return {
          text: `You reached <code>1e45 AM</code>! Tap <strong>Trigger Time-Fold</strong> in the gold Chronons card to earn <strong>+${d.chGain.format(st.notation)} CH</strong> and enter Era III!`,
          btnLabel: 'Trigger Time-Fold',
          action: () => eng.triggerTimeFold(),
        };
      }

      // Era III
      if (!eng.hasEpoch('ec3')) {
        return {
          text: `Spend Chronons in <strong>⏳ Chronon Epochs</strong> (start at <code>e0</code> → Branch C <code>ec3</code>) and reach <code>4</code>–<code>8</code> Time-Folds for permanent automation milestones.`,
          btnLabel: 'Open Epochs',
          action: () => this._switchTab('chronons'),
        };
      }

      // Era IV
      if (st.dilated) {
        return {
          text: `You are in <strong>Time Dilation</strong> harvesting Tachyon Flux! Stay a few minutes past <code>1e200 Q</code>, then Exit Dilation to push new records.`,
          btnLabel: 'Exit Dilation',
          action: () => eng.toggleDilation(),
        };
      }

      if (!eng.hasEpoch('ec5')) {
        return {
          text: `Enter <strong>Time Dilation</strong> in <strong>⏳ Chronon Epochs</strong> to farm <strong>Tachyon Flux</strong> (raises Quanta Exponent), then climb to <strong>Chrono-Trials Gateway (<code>ec5</code>)</strong>.`,
          btnLabel: 'Open Epochs',
          action: () => this._switchTab('chronons'),
        };
      }

      if (!eng.hasEpoch('ex2')) {
        return {
          text: `Clear <strong>Chrono-Trials (CT1–CT5)</strong> in <strong>⏳ Chronon Epochs</strong> and unlock Apex node <strong>Omega Foundry Blueprint (<code>ex2</code>, <code>1e18 CH</code>)</strong>!`,
          btnLabel: 'Open Epochs',
          action: () => this._switchTab('chronons'),
        };
      }

      // Era V-VI
      if (eng.segCount() < 8) {
        return {
          text: `Forge all <strong>8 Omega Core Segments</strong> in <strong>Ω Omega Core</strong> (${eng.segCount()}/8 forged). Synthesis Energy charges automatically!`,
          btnLabel: 'Open Omega Core',
          action: () => this._switchTab('omega'),
        };
      }

      if (eng.canIgniteOmega()) {
        return {
          text: `All requirements met! Open <strong>Ω Omega Core</strong> and click <strong>Ω Ignite Omega Singularity</strong> to win!`,
          btnLabel: 'Ignite Omega!',
          action: () => this._switchTab('omega'),
        };
      }

      return {
        text: `8/8 Segments forged! Push to <code>1e100,000 Q + 1e1,500 AM + 1e120 CH</code> using Dilation &amp; Warp to ignite the final Omega Singularity!`,
        btnLabel: 'Open Omega Core',
        action: () => this._switchTab('omega'),
      };
    }

    _renderReactor(dt, n) {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;

      // Overdrive & Accel
      const heatPct = eng.hasQC('qc5') ? 100 : Math.round(st.overdriveHeat * 100);
      this.el.overdriveMult.textContent = `×${d.overdriveMult.toFixed(2)}`;
      this.el.overdrivePct.textContent = `${heatPct}%`;
      this.el.heatFill.style.width = `${heatPct}%`;
      this.el.surgeBtn.disabled = st.activeChallenge === 'qc5';

      const accelCost = eng.getAccelCost();
      this.el.accelLevel.textContent = `Lv ${st.accelerator}`;
      this.el.accelMult.textContent = `×${d.accelMult.format(n)}`;
      this.el.accelCost.textContent = `${accelCost.format(n)} Q`;
      const canAccel = st.activeChallenge !== 'qc1' && st.quanta.gte(accelCost);
      this.el.accelBuyOne.disabled = !canAccel;
      this.el.accelBuyOne.classList.toggle('affordable', canAccel);
      this.el.accelBuyMax.disabled = !canAccel;
      this.el.accelBuyMax.classList.toggle('affordable', canAccel);

      const autoAccelUnlocked = eng.hasAM('am5');
      this.el.accelAutoBtn.classList.toggle('hidden', !autoAccelUnlocked);
      this.el.accelAutoBtn.classList.toggle('on', !!st.auto.accel);
      this.el.accelAutoBtn.textContent = st.auto.accel ? 'Auto ON' : 'Auto OFF';

      this.el.bulkMultLabel.textContent = `Every 10 bought multiplies tier output by ×${eng.getBulk10Mult().toFixed(2)}`;

      // 8 Tiers
      const maxAutoTier = eng.hasAM('am10') ? 7 : eng.hasAM('am9') ? 5 : eng.hasAM('am5') ? 1 : -1;
      for (let i = 0; i < 8; i++) {
        const ref = this.tierRefs[i];
        const t = st.tiers[i];
        const cost1 = eng.getTierCost(i);
        const rem = 10 - (t.bought % 10);
        const cost10 = cost1.mul(rem);
        const disabledByCT2 = st.activeChallenge === 'ct2' && i > 0;

        ref.multEl.textContent = `×${d.tierMults[i].format(n)}`;
        ref.amtEl.textContent = `${t.amount.format(n)} (${t.bought})`;
        ref.rateEl.textContent = i === 0 ? `+${d.qRate.format(n)} Q/s` : `+${d.tierRates[i].format(n)} T${i}/s`;

        ref.cost1.textContent = `${cost1.format(n)}`;
        ref.cost10.textContent = `${cost10.format(n)}`;

        const can1 = !disabledByCT2 && st.quanta.gte(cost1);
        const can10 = !disabledByCT2 && st.quanta.gte(cost10);
        ref.buy1.disabled = !can1;
        ref.buy1.classList.toggle('affordable', can1);
        ref.buy10.disabled = !can10;
        ref.buy10.classList.toggle('affordable', can10);
        ref.buymax.disabled = !can1;
        ref.buymax.classList.toggle('affordable', can1);

        const autoUnlocked = i <= maxAutoTier;
        ref.autoBtn.classList.toggle('hidden', !autoUnlocked);
        ref.autoBtn.classList.toggle('on', !!st.auto.tiers[i]);
        ref.autoBtn.textContent = st.auto.tiers[i] ? 'Auto ON' : 'Auto OFF';
      }

      this._drawReactorCanvas(dt);
    }

    _spawnBurst(count, color, speedScale = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (45 + Math.random() * 110) * speedScale;
        this.particles.push({
          x: 140 + Math.cos(ang) * 18,
          y: 140 + Math.sin(ang) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
          size: 1.6 + Math.random() * 2.0,
        });
      }
      if (this.particles.length > 140) {
        this.particles.splice(0, this.particles.length - 140);
      }
    }

    _getEraMilestoneProgress() {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const qLog = Math.max(0, st.quanta.add(1).log10());
      const amLog = Math.max(0, st.antimatter.add(1).log10());

      if (d.era === 1) {
        const pct = Math.min(1, qLog / 18);
        return { pct, label: `First Collapse: 1e18 Q (${Math.floor(pct * 100)}%)`, color: '#38bdf8' };
      }
      if (d.era === 2) {
        if (!eng.hasAM('am14')) {
          const pct = Math.min(1, amLog / 5.7);
          return { pct, label: `Break Horizon (5e5 AM): ${Math.floor(pct * 100)}%`, color: '#fb7144' };
        }
        const pct = Math.min(1, amLog / 45);
        return { pct, label: `First Time-Fold: 1e45 AM (${Math.floor(pct * 100)}%)`, color: '#fb7144' };
      }
      if (d.era === 3) {
        const pct = Math.min(1, qLog / 1000);
        return { pct, label: `1e1,000 Q & Time Dilation (${Math.floor(pct * 100)}%)`, color: '#f5c542' };
      }
      if (d.era === 4) {
        const pct = Math.min(1, qLog / 5000);
        return { pct, label: `Omega Foundry: 1e5,000 Q (${Math.floor(pct * 100)}%)`, color: '#f5c542' };
      }
      if (d.era === 5) {
        const segs = eng.segCount();
        const pct = Math.min(1, segs / 8);
        return { pct, label: `Omega Core Segments: ${segs} / 8 (${Math.floor(pct * 100)}%)`, color: '#fb7144' };
      }
      const pct = Math.min(1, d.victoryProgress / 100);
      return { pct, label: `Omega Singularity: ${(pct * 100).toFixed(1)}%`, color: '#f5c542' };
    }

    _drawReactorCanvas(dt) {
      const canvas = this.el.reactorCanvas;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = 280;
      const targetSize = Math.round(cssSize * dpr);
      if (canvas.width !== targetSize || canvas.height !== targetSize) {
        canvas.width = targetSize;
        canvas.height = targetSize;
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);

      const cx = cssSize / 2;
      const cy = cssSize / 2;
      ctx.clearRect(0, 0, cssSize, cssSize);

      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const heat = eng.hasQC('qc5') ? 1 : st.overdriveHeat;
      const qRateLog = Math.max(0, d.qRate.add(1).log10());
      const speed = (0.45 + Math.min(5.5, Math.log10(1 + qRateLog) * 1.15)) * (st.warpActive ? 2.4 : 1);
      this.coreAngle += dt * speed;

      // Update milestone label below core
      const ms = this._getEraMilestoneProgress();
      if (this.el.coreMilestoneLabel) {
        this.el.coreMilestoneLabel.textContent = ms.label;
      }

      // 1. Era-Evolving Background Plasma Aura
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 134);
      if (st.dilated) {
        grad.addColorStop(0, 'rgba(245, 197, 66, 0.50)');
        grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
        grad.addColorStop(1, 'rgba(7, 10, 14, 0)');
      } else if (d.era >= 5) {
        grad.addColorStop(0, 'rgba(245, 197, 66, 0.52)');
        grad.addColorStop(0.35, 'rgba(251, 113, 68, 0.25)');
        grad.addColorStop(0.7, 'rgba(56, 189, 248, 0.10)');
        grad.addColorStop(1, 'rgba(7, 10, 14, 0)');
      } else if (d.era >= 2) {
        grad.addColorStop(0, heat > 0.45 ? 'rgba(251, 113, 68, 0.46)' : 'rgba(56, 189, 248, 0.42)');
        grad.addColorStop(0.5, 'rgba(251, 113, 68, 0.14)');
        grad.addColorStop(1, 'rgba(7, 10, 14, 0)');
      } else {
        grad.addColorStop(0, heat > 0.5 ? 'rgba(251, 113, 68, 0.42)' : 'rgba(56, 189, 248, 0.38)');
        grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.10)');
        grad.addColorStop(1, 'rgba(7, 10, 14, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 134, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer Milestone Progress Ring (r = 133)
      ctx.strokeStyle = 'rgba(148, 173, 204, 0.10)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 133, 0, Math.PI * 2);
      ctx.stroke();

      if (ms.pct > 0.005) {
        ctx.strokeStyle = ms.color;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 133, -Math.PI / 2, -Math.PI / 2 + ms.pct * Math.PI * 2);
        ctx.stroke();
        ctx.lineCap = 'butt';
      }

      // 3. 8 Omega Crown Segments (r = 126) — lights up as Segments I-VIII are forged
      for (let s = 0; s < 8; s++) {
        const segId = this.data.OMEGA_SEGMENTS[s].id;
        const forged = eng.hasSeg(segId);
        const a0 = -Math.PI / 2 + (s / 8) * Math.PI * 2 + 0.05;
        const a1 = -Math.PI / 2 + ((s + 1) / 8) * Math.PI * 2 - 0.05;
        ctx.strokeStyle = forged
          ? '#f5c542'
          : d.era >= 5
          ? 'rgba(245, 197, 66, 0.22)'
          : 'rgba(148, 173, 204, 0.06)';
        ctx.lineWidth = forged ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 126, a0, a1);
        ctx.stroke();
      }

      // 4. Ambient Inward-Spiraling Quanta Motes
      const targetMotes = Math.min(28, 4 + Math.floor(qRateLog * 0.15) + d.era * 3);
      while (this.ambientMotes.length < targetMotes) {
        this.ambientMotes.push({
          ang: Math.random() * Math.PI * 2,
          r: 40 + Math.random() * 82,
          speed: 0.6 + Math.random() * 1.2,
          color: d.era >= 3 && Math.random() < 0.25 ? '#f5c542' : d.era >= 2 && Math.random() < 0.35 ? '#fb7144' : '#38bdf8',
          size: 1.0 + Math.random() * 1.3,
        });
      }
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        const warpBoost = st.warpActive ? 2.6 : 1.0;
        m.r -= dt * (18 + m.speed * 16) * warpBoost;
        m.ang += dt * m.speed * warpBoost;
        if (m.r < 28) {
          m.r = 118 + Math.random() * 8;
          m.ang = Math.random() * Math.PI * 2;
        }
        const mx = cx + Math.cos(m.ang) * m.r;
        const my = cy + Math.sin(m.ang) * m.r;
        ctx.fillStyle = st.warpActive ? '#34d399' : m.color;
        ctx.globalAlpha = Math.min(0.85, (m.r - 28) / 50);
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 5. Concentric Tier Rings (T1..T8) with Bulk-10 Arcs & Multi-Orbiter Trails
      for (let i = 0; i < 8; i++) {
        const tier = st.tiers[i];
        const active = tier.amount.gt(0);
        const radius = 38 + i * 10.6;
        const tierColor = i >= 5 ? '#f5c542' : i >= 3 ? '#fb7144' : '#38bdf8';

        // Base track
        ctx.strokeStyle = active
          ? (i >= 5 ? 'rgba(245, 197, 66, 0.22)' : i >= 3 ? 'rgba(251, 113, 68, 0.20)' : 'rgba(56, 189, 248, 0.22)')
          : 'rgba(148, 173, 204, 0.06)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (active) {
          // Bulk-10 progress arc (bought % 10)
          const bulkFrac = (tier.bought % 10) / 10;
          if (bulkFrac > 0) {
            ctx.strokeStyle = tierColor;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + bulkFrac * Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Orbiting nodes (1 to 4 based on log10 of tier amount)
          const amtLog = Math.max(0, tier.amount.add(1).log10());
          const orbCount = Math.min(4, 1 + Math.floor(amtLog / 12));
          const dir = i % 2 === 0 ? 1 : -1;
          const baseAng = this.coreAngle * dir * (1 + i * 0.14) + i * 0.85;

          for (let o = 0; o < orbCount; o++) {
            const ang = baseAng + (o / orbCount) * Math.PI * 2;
            // Motion trail arc
            ctx.strokeStyle = tierColor;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, ang - dir * 0.35, ang);
            ctx.stroke();

            // Glowing node
            ctx.globalAlpha = 1;
            const px = cx + Math.cos(ang) * radius;
            const py = cy + Math.sin(ang) * radius;
            ctx.fillStyle = tierColor;
            ctx.beginPath();
            ctx.arc(px, py, 2.7, 0, Math.PI * 2);
            ctx.fill();
          }

          // Cascade energy pulse toward next tier inward
          if (i > 0 && st.tiers[i - 1].amount.gt(0)) {
            const pulseAng = baseAng;
            const rOuter = radius;
            const rInner = 38 + (i - 1) * 10.6;
            ctx.strokeStyle = tierColor;
            ctx.globalAlpha = 0.24;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(pulseAng) * rOuter, cy + Math.sin(pulseAng) * rOuter);
            ctx.lineTo(cx + Math.cos(pulseAng) * rInner, cy + Math.sin(pulseAng) * rInner);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      // 6. Era-Evolving Inner Core Geometry
      const coreR = 29 + heat * 4;
      const sides = d.era >= 5 ? 8 : d.era >= 3 ? 6 : d.era >= 2 ? 4 : 3;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.coreAngle * 0.7);
      ctx.strokeStyle = d.era >= 3 ? 'rgba(245, 197, 66, 0.42)' : d.era >= 2 ? 'rgba(251, 113, 68, 0.42)' : 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let v = 0; v <= sides; v++) {
        const a = (v / sides) * Math.PI * 2;
        const x = Math.cos(a) * (coreR + 5);
        const y = Math.sin(a) * (coreR + 5);
        if (v === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Inner Core Ring
      ctx.strokeStyle = st.dilated ? '#f5c542' : st.warpActive ? '#34d399' : heat > 0.6 ? '#fb7144' : '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.stroke();

      // 7. Radial Burst Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Expanding Shockwaves
      for (let i = this.pulseWaves.length - 1; i >= 0; i--) {
        const pw = this.pulseWaves[i];
        pw.r += dt * 175;
        pw.alpha -= dt * 1.5;
        if (pw.alpha <= 0) {
          this.pulseWaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = pw.alpha;
        ctx.strokeStyle = pw.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, pw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    _renderAntimatter(n) {
      const eng = this.engine;
      const st = eng.state;
      const BN = this.BN;

      for (const u of this.data.AM_UPGRADES) {
        const ref = this.amCardRefs[u.id];
        const owned = !!st.amUpgrades[u.id];
        const cost = BN.from(u.cost);
        const can = !owned && st.antimatter.gte(cost);
        ref.btn.classList.toggle('owned', owned);
        ref.btn.classList.toggle('affordable', can);
        ref.btn.disabled = owned || !can;
        ref.costEl.textContent = owned ? 'OWNED' : `${cost.format(n)} AM`;
      }

      ['repAm1', 'repAm2'].forEach((k) => {
        const ref = this.repRefs[k];
        const cost = eng.getRepeatableCost(k);
        const can = st.antimatter.gte(cost);
        ref.lvEl.textContent = `Lv ${st[k]}`;
        ref.costEl.textContent = `${cost.format(n)} AM`;
        ref.btn.disabled = !can;
        ref.btn.classList.toggle('affordable', can);
      });

      // Automation Panel
      const cUnlocked = eng.hasAM('am18');
      this.autoEl.cBtn.disabled = !cUnlocked;
      this.autoEl.cBtn.classList.toggle('on', cUnlocked && st.auto.collapseEnabled);
      this.autoEl.cBtn.textContent = st.auto.collapseEnabled ? 'ON' : 'OFF';

      const fUnlocked = eng.hasMilestone('cm5');
      this.autoEl.fBtn.disabled = !fUnlocked;
      this.autoEl.fBtn.classList.toggle('on', fUnlocked && st.auto.foldEnabled);
      this.autoEl.fBtn.textContent = st.auto.foldEnabled ? 'ON' : 'OFF';

      const sUnlocked = eng.hasMilestone('cm7');
      this.autoEl.sBtn.disabled = !sUnlocked;
      this.autoEl.sBtn.classList.toggle('on', sUnlocked && st.auto.sinksEnabled);
      this.autoEl.sBtn.textContent = st.auto.sinksEnabled ? 'ON' : 'OFF';

      // QCs
      const qcUnlocked = eng.hasAM('am14');
      this.el.qcUnlockNote.textContent = qcUnlocked
        ? `Completed: ${eng.qcCount()} / 6`
        : 'Unlock via "Break Classical Limit" (5e5 AM)';
      for (const qc of this.data.QUANTUM_CHALLENGES) {
        const ref = this.qcRefs[qc.id];
        const done = eng.hasQC(qc.id);
        const running = st.activeChallenge === qc.id;
        ref.card.classList.toggle('completed', done);
        ref.card.classList.toggle('running', running);
        ref.btn.disabled = !qcUnlocked;
        ref.btn.textContent = running ? 'Exit Challenge' : done ? 'Replay (Done)' : 'Enter Challenge';
      }
    }

    _renderChronons(n) {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const BN = this.BN;

      for (const node of this.data.EPOCH_TREE) {
        const ref = this.epochRefs[node.id];
        const owned = !!st.epochNodes[node.id];
        const reqMet = node.req.every((r) => !!st.epochNodes[r]);
        const cost = BN.from(node.cost);
        const can = !owned && reqMet && st.chronons.gte(cost);
        ref.btn.classList.toggle('owned', owned);
        ref.btn.classList.toggle('affordable', can);
        ref.btn.disabled = owned || !can;
        ref.costEl.textContent = owned ? 'ACTIVE' : !reqMet ? 'Locked (Req)' : `${cost.format(n)} CH`;
      }

      // Dilation & Flux
      this.el.fluxBonusBadge.textContent = `+${d.fluxExpBonus.toFixed(4)} Exp`;
      this.el.fluxVal.textContent = st.tachyonFlux.format(n);
      this.el.fluxRate.textContent = `+${d.fluxRate.format(n)} /s`;
      const dilUnlocked = eng.hasEpoch('ec3');
      this.el.dilationBtn.disabled = !dilUnlocked || st.activeChallenge === 'ct3';
      this.el.dilationBtn.classList.toggle('active', st.dilated);
      this.el.dilationBtn.textContent = !dilUnlocked
        ? 'Locked (Unlock Epoch ec3)'
        : st.dilated
        ? 'Exit Time Dilation'
        : 'Enter Time Dilation';

      ['repCh1', 'repCh2', 'repCh3'].forEach((k) => {
        const ref = this.repRefs[k];
        const cost = eng.getRepeatableCost(k);
        const can = st.chronons.gte(cost);
        ref.lvEl.textContent = `Lv ${st[k]}`;
        ref.costEl.textContent = `${cost.format(n)} CH`;
        ref.btn.disabled = !can;
        ref.btn.classList.toggle('affordable', can);
      });

      // Milestones
      let doneM = 0;
      for (const m of this.data.CHRONON_MILESTONES) {
        const ref = this.milestoneRefs[m.id];
        const has = eng.hasMilestone(m.id);
        if (has) doneM++;
        ref.div.style.borderColor = has ? 'var(--c-success)' : '';
        ref.statusEl.textContent = has ? 'Unlocked' : 'Locked';
        ref.statusEl.style.color = has ? 'var(--c-success)' : '';
      }
      this.el.milestonesCount.textContent = `${doneM} / ${this.data.CHRONON_MILESTONES.length}`;

      // Chrono Trials
      const ctUnlocked = eng.hasEpoch('ec5');
      for (const ct of this.data.CHRONO_TRIALS) {
        const ref = this.ctRefs[ct.id];
        const done = eng.hasCT(ct.id);
        const running = st.activeChallenge === ct.id;
        ref.card.classList.toggle('completed', done);
        ref.card.classList.toggle('running', running);
        ref.btn.disabled = !ctUnlocked;
        ref.btn.textContent = running ? 'Exit Trial' : done ? 'Replay (Done)' : 'Enter Trial';
      }
    }

    _renderOmega(n) {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;
      const BN = this.BN;

      this.el.omegaEnergyVal.textContent = st.omegaEnergy.format(n);
      this.el.omegaEnergyRate.textContent = eng.hasEpoch('ex2')
        ? `+${d.omegaRate.format(n)} /s`
        : '+0 /s (Unlock Epoch ex2)';
      this.el.omegaSegCount.textContent = `${eng.segCount()} / 8`;

      const canIgnite = eng.canIgniteOmega();
      this.el.omegaIgniteBtn.disabled = !canIgnite;
      this.el.omegaIgniteBtn.classList.toggle('ready', canIgnite);

      const costScale = eng.hasMilestone('cm11') ? 0.5 : 1.0;
      for (const seg of this.data.OMEGA_SEGMENTS) {
        const ref = this.segRefs[seg.id];
        const forged = eng.hasSeg(seg.id);
        const costCH = BN.from(seg.costCH).mul(costScale);
        const costOm = BN.from(seg.costOmega || 0).mul(costScale);
        ref.costEl.textContent = `Cost: ${costCH.format(n)} CH + ${costOm.format(n)} Ω-Energy`;
        const canForge = !forged && eng.hasEpoch('ex2') &&
          st.quanta.gte(BN.from(seg.reqQ)) &&
          st.antimatter.gte(BN.from(seg.reqAM)) &&
          st.chronons.gte(BN.from(seg.reqCH)) &&
          st.chronons.gte(costCH) &&
          st.omegaEnergy.gte(costOm);

        ref.card.classList.toggle('completed', forged);
        ref.btn.disabled = forged || !canForge;
        ref.btn.textContent = forged ? 'Forged ✓' : 'Forge Segment';
      }

      for (const era of this.data.ERAS) {
        const ref = this.eraRefs[era.id];
        const isDone = d.era > era.id || st.victoryAchieved;
        const isCurrent = d.era === era.id && !st.victoryAchieved;
        ref.card.classList.toggle('completed', isDone);
        ref.card.classList.toggle('running', isCurrent);
        ref.badge.textContent = isDone ? 'Completed' : isCurrent ? 'Current Era' : 'Upcoming';
      }
    }

    _renderTelemetry(n) {
      const eng = this.engine;
      const st = eng.state;
      const d = eng.derived;

      this.el.statsDiagnostics.innerHTML = `
        <div>Real Time Elapsed: ${fmtDuration(st.totalRealTime)}</div>
        <div>Simulated Reactor Time (incl. Warp): ${fmtDuration(st.totalSimTime)}</div>
        <div>Total Quanta Produced: ${st.totalQuanta.format(n)}</div>
        <div>Total Antimatter Produced: ${st.totalAntimatter.format(n)}</div>
        <div>Total Chronons Produced: ${st.totalChronons.format(n)}</div>
        <div>Accelerator Multiplier: ×${d.accelMult.format(n)}</div>
        <div>Global Quanta Exponent: ^${d.qExp.toFixed(4)} (Flux +${d.fluxExpBonus.toFixed(4)})</div>
        <div>Vacuum Impedance Softcap: 1e${d.impStart} (^${d.impPow.toFixed(2)})</div>
        <div>Manual Reactor Surges: ${st.manualClicks}</div>
      `;

      this._drawTelemetryChart();
    }

    _drawTelemetryChart() {
      const canvas = this.el.telemetryCanvas;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const samples = this.engine.historySamples;
      if (samples.length < 2) {
        ctx.fillStyle = '#64788f';
        ctx.font = '12px Inter, sans-serif';
        ctx.fillText('Collecting reactor telemetry samples...', 16, h / 2);
        return;
      }

      let maxY = 10;
      for (const s of samples) {
        if (s.logQ > maxY) maxY = s.logQ;
      }

      const drawSeries = (key, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        samples.forEach((s, idx) => {
          const x = (idx / (samples.length - 1)) * (w - 20) + 10;
          const y = h - 14 - (s[key] / maxY) * (h - 28);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };

      drawSeries('logQ', '#38bdf8');
      drawSeries('logAM', '#fb7144');
      drawSeries('logCH', '#f5c542');

      ctx.fillStyle = '#9fb0c4';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(`Peak log10: ${maxY.toFixed(1)}`, 10, 16);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.gameUI = new GameUI();
  });
})(window || globalThis);
