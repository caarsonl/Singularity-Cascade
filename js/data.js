/**
 * Singularity Cascade — Game Content & Balancing Definitions
 * 3 Currencies: Quanta (Q), Antimatter (AM), Chronons (CH)
 * 6 Eras spanning ~100 hours to Omega Singularity (1e100,000 Q + 1e1,500 AM + 1e120 CH + 8 Omega Segments)
 */
(function (global) {
  'use strict';

  const TIERS = [
    { id: 0, name: 'Micro-Emitter',     code: 'T1', baseCost: '10',   costStep: 1e2,  baseProd: 1.0,  desc: 'Emits raw Quanta directly into the containment bus.' },
    { id: 1, name: 'Quark Collider',    code: 'T2', baseCost: '1e2',  costStep: 1e3,  baseProd: 0.45, desc: 'Synthesizes Micro-Emitters from high-spin quark pairs.' },
    { id: 2, name: 'Plasma Torus',      code: 'T3', baseCost: '1e4',  costStep: 1e4,  baseProd: 0.35, desc: 'Assembles Quark Colliders inside a magnetic torus.' },
    { id: 3, name: 'Tachyon Loom',      code: 'T4', baseCost: '1e6',  costStep: 1e5,  baseProd: 0.28, desc: 'Weaves Plasma Tori faster than classical light cones.' },
    { id: 4, name: 'Zero-Point Well',   code: 'T5', baseCost: '1e9',  costStep: 1e6,  baseProd: 0.22, desc: 'Extracts Tachyon Looms from quantum vacuum fluctuations.' },
    { id: 5, name: 'Dyson Lattice',     code: 'T6', baseCost: '1e12', costStep: 1e7,  baseProd: 0.18, desc: 'Condenses Zero-Point Wells across stellar shells.' },
    { id: 6, name: 'Hawking Spire',     code: 'T7', baseCost: '1e15', costStep: 1e8,  baseProd: 0.14, desc: 'Radiates Dyson Lattices from micro black hole horizons.' },
    { id: 7, name: 'Vacuum Singularity',code: 'T8', baseCost: '1e19', costStep: 1e9,  baseProd: 0.10, desc: 'Collapses spacetime metrics into Hawking Spires.' },
  ];

  // 20 Antimatter Upgrades (Row 1..4)
  const AM_UPGRADES = [
    // Row 1: Ignition & Early Automation
    { id: 'am1',  row: 1, name: 'Phase Primer',        cost: '1',     desc: 'Start every Collapse with 1e4 Quanta and gain ×5 to all Reactor Tiers.' },
    { id: 'am2',  row: 1, name: 'Harmonic Bulk',       cost: '2',     desc: 'Bulk-10 multiplier increases from ×2.2 to ×2.9 per 10 bought.' },
    { id: 'am3',  row: 1, name: 'Overdrive Core',      cost: '4',     desc: 'Reactor Overdrive cap increases from ×3 to ×10 and decays 50% slower.' },
    { id: 'am4',  row: 1, name: 'Accelerator Link',    cost: '8',     desc: 'Reactor Accelerator base multiplier increases from ×1.18 to ×1.28.' },
    { id: 'am5',  row: 1, name: 'Auto-T1 & T2',        cost: '15',    desc: 'Unlocks Autobuyers for T1 Micro-Emitters, T2 Colliders, and Accelerator.' },

    // Row 2: Cascade Scaling
    { id: 'am6',  row: 2, name: 'Antimatter Reservoir',cost: '35',    desc: 'Unspent Antimatter boosts all Reactor Tiers by (1 + AM)^0.65.' },
    { id: 'am7',  row: 2, name: 'Lower Tier Surge',    cost: '90',    desc: 'Tiers 1–4 gain a flat ×50 production multiplier.' },
    { id: 'am8',  row: 2, name: 'Upper Tier Surge',    cost: '220',   desc: 'Tiers 5–8 gain a flat ×50 production multiplier.' },
    { id: 'am9',  row: 2, name: 'Auto-T3 to T6',       cost: '600',   desc: 'Unlocks Autobuyers for Reactor Tiers 3 through 6.' },
    { id: 'am10', row: 2, name: 'Full Bus Automation', cost: '2e3',   desc: 'Unlocks T7 & T8 Autobuyers and keeps 1e8 starting Quanta on Collapse.' },

    // Row 3: Infinity Break & Challenges
    { id: 'am11', row: 3, name: 'Quantum Yield',       cost: '6e3',   desc: 'Multiply Antimatter gain from Collapses by ×10.' },
    { id: 'am12', row: 3, name: 'Bulk Resonance II',   cost: '2.5e4', desc: 'Bulk-10 multiplier increases from ×2.9 to ×4.2 per 10 bought.' },
    { id: 'am13', row: 3, name: 'Passive Annihilation',cost: '1e5',   desc: 'Passively generate 5% of your pending Collapse Antimatter per second.' },
    { id: 'am14', row: 3, name: 'Break Classical Limit',cost: '5e5',  desc: 'Unlocks Quantum Challenges (QCs) and breaks past 1e308 Quanta.' },
    { id: 'am15', row: 3, name: 'Collapse Momentum',   cost: '3e6',   desc: 'Total Collapses boost Antimatter gain by (1 + Collapses)^1.0.' },

    // Row 4: Horizon Push toward Chronons
    { id: 'am16', row: 4, name: 'Logarithmic Feedback',cost: '2e8',   desc: 'Quanta exponent boosts T5–T8 by (1 + log10(Q))^3.5.' },
    { id: 'am17', row: 4, name: 'Accelerator Mastery', cost: '5e11',  desc: 'Accelerator power increases to ×1.45 per level and costs scale 20% slower.' },
    { id: 'am18', row: 4, name: 'Auto-Collapse',       cost: '5e15',  desc: 'Unlocks customizable Auto-Collapse threshold and boosts AM gain ×50.' },
    { id: 'am19', row: 4, name: 'Challenge Mastery',   cost: '1e21',  desc: 'Each completed Quantum Challenge multiplies all Quanta by ×1e3 & AM by ×30.' },
    { id: 'am20', row: 4, name: 'Temporal Threshold',  cost: '1e30',  desc: 'Raises global Quanta exponent by +0.04 and increases AM exponent by +0.03.' },
  ];

  // 6 Quantum Challenges (unlocked via am14)
  const QUANTUM_CHALLENGES = [
    {
      id: 'qc1',
      name: 'QC1: Thermal Lock',
      goal: '1e24',
      condition: 'Reactor Accelerator is completely disabled.',
      reward: 'Accelerator base power +0.15 and ×40 to all Reactor Tiers.'
    },
    {
      id: 'qc2',
      name: 'QC2: Isolated Cascade',
      goal: '1e32',
      condition: 'Tiers 2–8 produce at only 1% cascade efficiency.',
      reward: 'Cascade production between all tiers is ×6 stronger and ×250 T1.'
    },
    {
      id: 'qc3',
      name: 'QC3: Decay Field',
      goal: '1e44',
      condition: 'Global production decays rapidly as Collapse time increases.',
      reward: 'Time spent in Collapse now boosts production up to ×1e4, and Auto-Collapse runs 3× faster.'
    },
    {
      id: 'qc4',
      name: 'QC4: Heavy Compression',
      goal: '1e62',
      condition: 'Tier bulk-10 cost steps are raised to ^1.45.',
      reward: 'Permanently reduces bulk-10 cost scaling exponent by 18%.'
    },
    {
      id: 'qc5',
      name: 'QC5: Zero Overdrive',
      goal: '1e82',
      condition: 'Manual core clicks & Overdrive are disabled; T1 starts at 1e6.',
      reward: 'Reactor Overdrive stays permanently at 100% + ×1e5 global Quanta.'
    },
    {
      id: 'qc6',
      name: 'QC6: Horizon Shear',
      goal: '1e115',
      condition: 'All Quanta production is raised to ^0.55.',
      reward: 'Global Quanta exponent +0.045 and ×1e4 Antimatter gain.'
    },
  ];

  // 24-Node Chronon Epoch Tree
  const EPOCH_TREE = [
    // Tier 0 Root
    { id: 'e0', branch: 'core', tier: 0, cost: '1', req: [],
      name: 'Temporal Ignition',
      desc: '×100 Quanta, ×5 Antimatter, and keep Quantum Challenges on Time-Fold.' },

    // Branch A: Cascade Acceleration
    { id: 'ea1', branch: 'cascade', tier: 1, cost: '3', req: ['e0'],
      name: 'Tachyon Overclock',
      desc: 'Bulk-10 multiplier increases by +1.0 (stacks with AM upgrades).' },
    { id: 'ea2', branch: 'cascade', tier: 2, cost: '25', req: ['ea1'],
      name: 'Hyper-Emitter Matrix',
      desc: 'All Reactor Tiers gain ×1e4 and T1–T8 base costs are divided by 1e4.' },
    { id: 'ea3', branch: 'cascade', tier: 3, cost: '800', req: ['ea2'],
      name: 'Singularity Loop',
      desc: 'T8 Vacuum Singularity feeds 4% of its log power back into T1 as a flat exponent.' },
    { id: 'ea4', branch: 'cascade', tier: 4, cost: '5e4', req: ['ea3'],
      name: 'Bulk Quantum Leap',
      desc: 'Bulk-10 multiplier becomes ×6.0 base and scales +0.03 per Epoch Node.' },
    { id: 'ea5', branch: 'cascade', tier: 5, cost: '5e8', req: ['ea4'],
      name: 'Cascade Exponent',
      desc: 'Raises global Quanta exponent by +0.055 and pushes Impedance Softcap to 1e900.' },

    // Branch B: Antimatter Singularity
    { id: 'eb1', branch: 'antimatter', tier: 1, cost: '3', req: ['e0'],
      name: 'Eternal Reservoir',
      desc: 'Keep all Antimatter Upgrades across Time-Folds and start with 1e12 AM.' },
    { id: 'eb2', branch: 'antimatter', tier: 2, cost: '30', req: ['eb1'],
      name: 'Annihilation Flood',
      desc: 'Passive AM generation rises to 100%/s of pending Collapse gain and AM gain ×100.' },
    { id: 'eb3', branch: 'antimatter', tier: 3, cost: '1.2e3', req: ['eb2'],
      name: 'Horizon Expander',
      desc: 'Antimatter prestige exponent increases by +0.035.' },
    { id: 'eb4', branch: 'antimatter', tier: 4, cost: '1e5', req: ['eb3'],
      name: 'Antimatter Softcap Breaker',
      desc: 'Weakens the Antimatter Horizon softcap above 1e100 AM by 40%.' },
    { id: 'eb5', branch: 'antimatter', tier: 5, cost: '1e9', req: ['eb4'],
      name: 'Plasma Echo',
      desc: 'Antimatter raises Chronon gain by (1 + log10(AM))^1.6.' },

    // Branch C: Temporal Dilation
    { id: 'ec1', branch: 'dilation', tier: 1, cost: '5', req: ['e0'],
      name: 'Warp Capacitor',
      desc: 'Reactor Overclock speed increases to 6× (charges passively up to 6h).' },
    { id: 'ec2', branch: 'dilation', tier: 2, cost: '60', req: ['ec1'],
      name: 'Chrono-Compression',
      desc: 'Offline progress efficiency increases to 100% and capacitor charges 2× faster.' },
    { id: 'ec3', branch: 'dilation', tier: 3, cost: '5e3', req: ['ec2'],
      name: 'Unlock Time Dilation',
      desc: 'Unlocks Time Dilation Mode & Tachyon Flux harvesting (Era IV gateway!).' },
    { id: 'ec4', branch: 'dilation', tier: 4, cost: '5e5', req: ['ec3'],
      name: 'Flux Amplifier',
      desc: 'Tachyon Flux generation ×15 and Dilation penalty softens from ^0.65 to ^0.72.' },
    { id: 'ec5', branch: 'dilation', tier: 5, cost: '5e10', req: ['ec4'],
      name: 'Chrono-Trials Gateway',
      desc: 'Unlocks the 5 Chrono-Trials and boosts Chronon gain ×25.' },

    // Branch D: Triad Convergence (3-Currency Synergy)
    { id: 'ed1', branch: 'triad', tier: 1, cost: '8', req: ['e0'],
      name: 'Triad Link I: Q → AM',
      desc: 'Quanta directly multiplies Antimatter gain by (1 + log10(Q))^2.0.' },
    { id: 'ed2', branch: 'triad', tier: 2, cost: '100', req: ['ed1'],
      name: 'Triad Link II: CH → Q',
      desc: 'Unspent Chronons boost all Reactor Tiers by (1 + CH)^1.2.' },
    { id: 'ed3', branch: 'triad', tier: 3, cost: '2.5e3', req: ['ed2'],
      name: 'Triad Link III: Resonance',
      desc: 'Each Chronon Time-Fold permanently adds +0.002 to Quanta exponent (cap +0.06).' },
    { id: 'ed4', branch: 'triad', tier: 4, cost: '2e5', req: ['ed3'],
      name: 'Impedance Dampener',
      desc: 'Reduces Vacuum Impedance softcap severity above 1e350 Quanta.' },
    { id: 'ed5', branch: 'triad', tier: 5, cost: '2e10', req: ['ed4'],
      name: 'Triad Harmonic',
      desc: 'All 3 currencies synergize exponentially: +0.04 Quanta exp, +0.03 AM exp, +0.03 CH exp.' },

    // Apex Nodes (Era V -> VI)
    { id: 'ex1', branch: 'apex', tier: 6, cost: '1e16', req: ['ea5', 'eb5'],
      name: 'Hyper-Cascade Core',
      desc: 'Tiers 1–8 multiply each other symmetrically; pushes Vacuum Impedance to 1e4,400.' },
    { id: 'ex2', branch: 'apex', tier: 6, cost: '1e18', req: ['ec5', 'ed5'],
      name: 'Omega Foundry Blueprint',
      desc: 'Unlocks the 8 Omega Core Segments and increases Chronon prestige exponent +0.04.' },
    { id: 'ex3', branch: 'apex', tier: 7, cost: '1e28', req: ['ex1', 'ex2'],
      name: 'Singularity Catalyst',
      desc: 'Doubles Tachyon Flux exponent power and unlocks Hyper-Overclock (12× speed).' },
  ];

  // 12 Chronon Milestones (Auto-awarded by Time-Fold count or total Chronons)
  const CHRONON_MILESTONES = [
    { id: 'cm1',  type: 'folds', target: 1,     name: 'First Fold',        desc: 'Start Collapses with 1e12 Quanta and keep AM Row 1 upgrades.' },
    { id: 'cm2',  type: 'folds', target: 2,     name: 'Second Fold',       desc: 'Autobuyers run every frame (no delay) and buy Max.' },
    { id: 'cm3',  type: 'folds', target: 4,     name: 'Temporal Anchor',   desc: 'Keep Quantum Challenges permanently across Time-Folds.' },
    { id: 'cm4',  type: 'folds', target: 8,     name: 'Auto-Matrix',       desc: 'Automatically purchase all Antimatter Upgrades when affordable.' },
    { id: 'cm5',  type: 'folds', target: 15,    name: 'Fold Momentum',     desc: 'Start Time-Folds with 1e20 AM and unlock Auto-Time-Fold.' },
    { id: 'cm6',  type: 'ch',    target: '1e3', name: 'Kilochronon',       desc: 'Passively generate 5% of pending Chronons per second.' },
    { id: 'cm7',  type: 'ch',    target: '1e6', name: 'Megachronon',       desc: 'Repeatable AM & CH sinks can be auto-purchased.' },
    { id: 'cm8',  type: 'ch',    target: '1e10',name: 'Gigachronon',       desc: 'Global Quanta exponent +0.03 and Warp Capacitor cap +4h.' },
    { id: 'cm9',  type: 'ch',    target: '1e18',name: 'Terachronon',       desc: 'Tachyon Flux is generated passively at 10% rate even outside Dilation.' },
    { id: 'cm10', type: 'ch',    target: '1e30',name: 'Exachronon',        desc: 'Passive Chronons rise to 50%/s and AM Softcap weakens by another 25%.' },
    { id: 'cm11', type: 'ch',    target: '1e55',name: 'Zettachronon',      desc: 'Quanta exponent +0.05 and Omega Segment costs are halved.' },
    { id: 'cm12', type: 'ch',    target: '1e85',name: 'Astral Horizon',    desc: 'Antimatter & Chronon exponents +0.04; unlocks Final Singularity Convergence.' },
  ];

  // 5 Chrono-Trials (Unlocked via ec5)
  const CHRONO_TRIALS = [
    {
      id: 'ct1',
      name: 'CT1: Classical Drought',
      goalAM: '1e110',
      condition: 'All Antimatter Upgrades (except Automation) are disabled.',
      reward: 'Global Quanta exponent +0.05 and AM gain ×1e6.'
    },
    {
      id: 'ct2',
      name: 'CT2: Monolithic Emitter',
      goalAM: '1e135',
      condition: 'Only Tier 1 Micro-Emitters can be purchased or operate.',
      reward: 'T1 produces ×1e25 more and Bulk-10 mult +1.5.'
    },
    {
      id: 'ct3',
      name: 'CT3: Eternal Dilation',
      goalAM: '1e175',
      condition: 'Permanently trapped in Time Dilation (^0.60 exponent).',
      reward: 'Tachyon Flux exponent bonus ×1.5 and passive Flux +25%/s.'
    },
    {
      id: 'ct4',
      name: 'CT4: Severed Triad',
      goalAM: '1e240',
      condition: 'All Triad Link upgrades and Chronon passive boosts are disabled.',
      reward: 'Weakens Vacuum Impedance softcap & pushes start +4,000.'
    },
    {
      id: 'ct5',
      name: 'CT5: Omega Compression',
      goalAM: '1e340',
      condition: 'Quanta, AM, and Accelerator gains are all raised to ^0.50.',
      reward: 'Global Quanta exponent +0.09, AM exponent +0.05, CH exponent +0.04.'
    },
  ];

  // 8 Omega Core Segments (Endgame 55h -> 100h assembly)
  const OMEGA_SEGMENTS = [
    { id: 'seg1', name: 'Segment I: Containment Shell',      reqQ: '1e2000',   reqAM: '1e160',  reqCH: '1e12',  costCH: '1e11',  costOmega: '2.5e5', bonus: 'Quanta Exponent +0.05 & Vacuum Impedance softcap pushed to 1e2,500.' },
    { id: 'seg2', name: 'Segment II: Hadron Injector',       reqQ: '1e4500',   reqAM: '1e230',  reqCH: '1e18',  costCH: '1e17',  costOmega: '8e5',   bonus: 'Bulk-10 multiplier +2.5 and Accelerator power +0.35.' },
    { id: 'seg3', name: 'Segment III: Antimatter Annulus',   reqQ: '1e9000',   reqAM: '1e320',  reqCH: '1e26',  costCH: '1e24',  costOmega: '2.2e6', bonus: 'Antimatter Exponent +0.05 and AM softcap weakened by 30%.' },
    { id: 'seg4', name: 'Segment IV: Tachyon Gyroscope',     reqQ: '1e16000',  reqAM: '1e440',  reqCH: '1e36',  costCH: '1e34',  costOmega: '5.5e6', bonus: 'Tachyon Flux exponent ceiling raised & Flux gain ×1e3.' },
    { id: 'seg5', name: 'Segment V: Temporal Prism',         reqQ: '1e25000',  reqAM: '1e600',  reqCH: '1e48',  costCH: '1e45',  costOmega: '1.1e7', bonus: 'Chronon Exponent +0.055 and Warp Capacitor Overclock up to 16×.' },
    { id: 'seg6', name: 'Segment VI: Dyson Event Horizon',   reqQ: '1e36000',  reqAM: '1e800',  reqCH: '1e65',  costCH: '1e62',  costOmega: '1.8e7', bonus: 'Quanta Exponent +0.09 & Vacuum Impedance pushed to 1e25,000 (+0.04 power).' },
    { id: 'seg7', name: 'Segment VII: Triad Singularity',    reqQ: '1e60000',  reqAM: '1e1080', reqCH: '1e88',  costCH: '1e84',  costOmega: '2.8e7', bonus: 'All 3 currencies feed each other at Hyper-Triad efficiency (Quanta Exp +0.11).' },
    { id: 'seg8', name: 'Segment VIII: Omega Crown',         reqQ: '1e88000',  reqAM: '1e1380', reqCH: '1e110', costCH: '1e106', costOmega: '4.2e7', bonus: 'Unlocks the Final Omega Collapse at 1e100,000 Q + 1e1,500 AM + 1e120 CH!' },
  ];

  // Victory Requirements (100-Hour Finish Line)
  const VICTORY_GOAL = {
    quanta: '1e100000',
    antimatter: '1e1500',
    chronons: '1e120',
    segments: 8,
  };

  // 6 Grand Eras (for progress tracking & narrative telemetry)
  const ERAS = [
    { id: 1, name: 'Era I: Quantum Ignition',        timeHint: '0h – 1.5h',   targetDesc: 'Reach 1e18 Quanta & trigger your first Antimatter Collapses.' },
    { id: 2, name: 'Era II: Antimatter Cascade',     timeHint: '1.5h – 8h',   targetDesc: 'Break 1e308 Quanta, clear 6 Quantum Challenges & reach 1e45 Antimatter.' },
    { id: 3, name: 'Era III: Temporal Epoch',        timeHint: '8h – 25h',    targetDesc: 'Ascend to Chronons, climb the Epoch Tree & breach 1e1,000 Quanta.' },
    { id: 4, name: 'Era IV: Dilation & Shear',       timeHint: '25h – 55h',   targetDesc: 'Enter Time Dilation, harvest Tachyon Flux & conquer 5 Chrono-Trials.' },
    { id: 5, name: 'Era V: Hyper-Cascade Foundry',   timeHint: '55h – 85h',   targetDesc: 'Forge all 8 Omega Core Segments across 1e5,000 to 1e95,000 Quanta.' },
    { id: 6, name: 'Era VI: Omega Singularity',      timeHint: '85h – 100h',  targetDesc: 'Reach 1e100,000 Quanta, 1e1,500 AM & 1e120 Chronons to ignite Omega!' },
  ];

  global.GAME_DATA = {
    TIERS,
    AM_UPGRADES,
    QUANTUM_CHALLENGES,
    EPOCH_TREE,
    CHRONON_MILESTONES,
    CHRONO_TRIALS,
    OMEGA_SEGMENTS,
    VICTORY_GOAL,
    ERAS,
  };
})(window || globalThis);
