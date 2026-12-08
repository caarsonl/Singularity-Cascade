/**
 * Singularity Cascade — High-Precision BigNumber Engine (BN)
 * Supports values from 10^-300 up to 10^(9e15) with O(1) arithmetic.
 */
(function (global) {
  'use strict';

  const SUFFIXES = [
    '', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',
    'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc',
    'Vg', 'UVg', 'DVg', 'TVg', 'QaVg', 'QiVg', 'SxVg', 'SpVg', 'OcVg', 'NoVg',
    'Tg', 'UTg', 'DTg', 'TTg', 'QaTg', 'QiTg', 'SxTg', 'SpTg', 'OcTg', 'NoTg',
    'Qd', 'UQd', 'DQd', 'TQd', 'QaQd', 'QiQd', 'SxQd', 'SpQd', 'OcQd', 'NoQd',
    'Qn', 'UQn', 'DQn', 'TQn', 'QaQn', 'QiQn', 'SxQn', 'SpQn', 'OcQn', 'NoQn',
    'Se', 'USe', 'DSe', 'TSe', 'QaSe', 'QiSe', 'SxSe', 'SpSe', 'OcSe', 'NoSe',
    'St', 'USt', 'DSt', 'TSt', 'QaSt', 'QiSt', 'SxSt', 'SpSt', 'OcSt', 'NoSt',
    'Og', 'UOg', 'DOg', 'TOg', 'QaOg', 'QiOg', 'SxOg', 'SpOg', 'OcOg', 'NoOg',
    'Ng', 'UNg', 'DNg', 'TNg', 'QaNg', 'QiNg', 'SxNg', 'SpNg', 'OcNg', 'NoNg',
    'Ce'
  ];

  class BN {
    constructor(m = 0, e = 0) {
      this.m = m;
      this.e = e;
      this._normalize();
    }

    _normalize() {
      if (this.m === 0 || !Number.isFinite(this.m) || !Number.isFinite(this.e)) {
        if (this.m === Infinity || this.e === Infinity) {
          this.m = 1;
          this.e = 1e15;
          return this;
        }
        this.m = 0;
        this.e = 0;
        return this;
      }

      if (!Number.isInteger(this.e)) {
        const floorE = Math.floor(this.e);
        const frac = this.e - floorE;
        this.m *= Math.pow(10, frac);
        this.e = floorE;
      }

      const absM = Math.abs(this.m);
      if (absM < 1 || absM >= 10) {
        const shift = Math.floor(Math.log10(absM));
        if (Number.isFinite(shift)) {
          this.m /= Math.pow(10, shift);
          this.e += shift;
        }
      }

      // Guard floating point boundary 9.999999999999999 -> 10
      if (Math.abs(this.m) >= 10) {
        this.m /= 10;
        this.e += 1;
      } else if (Math.abs(this.m) > 0 && Math.abs(this.m) < 1) {
        this.m *= 10;
        this.e -= 1;
      }

      if (this.e < -1e15) {
        this.m = 0;
        this.e = 0;
      }
      return this;
    }

    static from(v) {
      if (v instanceof BN) return new BN(v.m, v.e);
      if (typeof v === 'number') {
        if (v === 0 || Number.isNaN(v)) return new BN(0, 0);
        return new BN(v, 0);
      }
      if (typeof v === 'string') {
        const s = v.trim();
        if (!s || s === '0') return new BN(0, 0);
        const parts = s.toLowerCase().split('e');
        if (parts.length === 1) {
          const n = parseFloat(parts[0]);
          return Number.isNaN(n) ? new BN(0, 0) : new BN(n, 0);
        }
        if (parts.length === 2) {
          const m = parts[0] === '' ? 1 : parseFloat(parts[0]);
          const e = parseFloat(parts[1]);
          if (Number.isNaN(m) || Number.isNaN(e)) return new BN(0, 0);
          return new BN(m, e);
        }
      }
      if (v && typeof v === 'object' && typeof v.m === 'number' && typeof v.e === 'number') {
        return new BN(v.m, v.e);
      }
      return new BN(0, 0);
    }

    static fromME(m, e) {
      return new BN(m, e);
    }

    static pow10(exp) {
      if (!Number.isFinite(exp)) return new BN(0, 0);
      if (exp < -1e15) return new BN(0, 0);
      return new BN(1, exp);
    }

    clone() {
      const b = Object.create(BN.prototype);
      b.m = this.m;
      b.e = this.e;
      return b;
    }

    isZero() {
      return this.m === 0;
    }

    sign() {
      return this.m > 0 ? 1 : this.m < 0 ? -1 : 0;
    }

    toNumber() {
      if (this.m === 0) return 0;
      if (this.e > 308) return this.m > 0 ? Infinity : -Infinity;
      if (this.e < -308) return 0;
      return this.m * Math.pow(10, this.e);
    }

    log10() {
      if (this.m <= 0) return -Infinity;
      return this.e + Math.log10(this.m);
    }

    ln() {
      if (this.m <= 0) return -Infinity;
      return this.log10() * Math.LN10;
    }

    cmp(other) {
      const b = other instanceof BN ? other : BN.from(other);
      if (this.m === 0 && b.m === 0) return 0;
      if (this.m === 0) return b.m > 0 ? -1 : 1;
      if (b.m === 0) return this.m > 0 ? 1 : -1;
      if (this.m > 0 && b.m < 0) return 1;
      if (this.m < 0 && b.m > 0) return -1;
      const sign = this.m > 0 ? 1 : -1;
      if (this.e !== b.e) return this.e > b.e ? sign : -sign;
      if (this.m === b.m) return 0;
      return this.m > b.m ? 1 : -1;
    }

    gt(other) { return this.cmp(other) > 0; }
    gte(other) { return this.cmp(other) >= 0; }
    lt(other) { return this.cmp(other) < 0; }
    lte(other) { return this.cmp(other) <= 0; }
    eq(other) { return this.cmp(other) === 0; }

    add(other) {
      const b = other instanceof BN ? other : BN.from(other);
      if (this.m === 0) return b.clone();
      if (b.m === 0) return this.clone();
      const diff = this.e - b.e;
      if (diff > 15) return this.clone();
      if (diff < -15) return b.clone();
      if (diff >= 0) {
        return new BN(this.m + b.m * Math.pow(10, -diff), this.e);
      }
      return new BN(b.m + this.m * Math.pow(10, diff), b.e);
    }

    sub(other) {
      const b = other instanceof BN ? other : BN.from(other);
      return this.add(new BN(-b.m, b.e));
    }

    subClamp(other) {
      const res = this.sub(other);
      return res.m < 0 ? new BN(0, 0) : res;
    }

    mul(other) {
      const b = other instanceof BN ? other : BN.from(other);
      if (this.m === 0 || b.m === 0) return new BN(0, 0);
      return new BN(this.m * b.m, this.e + b.e);
    }

    div(other) {
      const b = other instanceof BN ? other : BN.from(other);
      if (this.m === 0 || b.m === 0) return new BN(0, 0);
      return new BN(this.m / b.m, this.e - b.e);
    }

    pow(exp) {
      const p = exp instanceof BN ? exp.toNumber() : exp;
      if (p === 0) return new BN(1, 0);
      if (this.m <= 0) return new BN(0, 0);
      if (p === 1) return this.clone();
      const lg = this.log10() * p;
      return BN.pow10(lg);
    }

    sqrt() {
      return this.pow(0.5);
    }

    floor() {
      if (this.m === 0) return new BN(0, 0);
      if (this.e >= 15) return this.clone();
      if (this.e < 0) return this.m > 0 ? new BN(0, 0) : new BN(-1, 0);
      return BN.from(Math.floor(this.toNumber()));
    }

    static max(a, b) {
      const ba = a instanceof BN ? a : BN.from(a);
      const bb = b instanceof BN ? b : BN.from(b);
      return ba.gte(bb) ? ba.clone() : bb.clone();
    }

    static min(a, b) {
      const ba = a instanceof BN ? a : BN.from(a);
      const bb = b instanceof BN ? b : BN.from(b);
      return ba.lte(bb) ? ba.clone() : bb.clone();
    }

    toJSON() {
      return { m: this.m, e: this.e };
    }

    static fromJSON(obj) {
      if (!obj) return new BN(0, 0);
      return new BN(obj.m || 0, obj.e || 0);
    }

    format(notation = 'scientific', decimals = 2) {
      if (this.m === 0) return '0';
      if (this.e < -4) return this.toNumber().toExponential(decimals);
      if (this.e < 3) {
        const val = this.toNumber();
        if (Math.abs(val) < 10 && !Number.isInteger(val)) {
          return val.toFixed(Math.min(decimals, 2)).replace(/\.?0+$/, '');
        }
        return Math.floor(val).toString();
      }
      if (this.e < 6 && notation !== 'logarithm') {
        const val = Math.floor(this.toNumber());
        return val.toLocaleString('en-US');
      }

      if (notation === 'logarithm') {
        const lg = this.log10();
        if (lg >= 1e6) {
          return 'ee' + Math.log10(lg).toFixed(2);
        }
        return 'e' + lg.toFixed(decimals);
      }

      if (notation === 'standard') {
        const idx = Math.floor(this.e / 3);
        if (idx < SUFFIXES.length) {
          const scaled = this.m * Math.pow(10, this.e % 3);
          return scaled.toFixed(decimals) + ' ' + SUFFIXES[idx];
        }
      }

      if (notation === 'engineering') {
        const mod = ((this.e % 3) + 3) % 3;
        const engE = this.e - mod;
        const scaled = this.m * Math.pow(10, mod);
        if (engE >= 1e6) {
          return scaled.toFixed(decimals) + 'e' + engE.toExponential(2);
        }
        return scaled.toFixed(decimals) + 'e' + engE.toLocaleString('en-US');
      }

      // Default: scientific
      if (this.e >= 1e6) {
        const expBN = BN.from(this.e);
        return this.m.toFixed(decimals) + 'e' + expBN.format('scientific', 2);
      }
      if (this.e >= 10000) {
        return this.m.toFixed(decimals) + 'e' + this.e.toLocaleString('en-US');
      }
      return this.m.toFixed(decimals) + 'e' + this.e;
    }
  }

  BN.ZERO = Object.freeze(new BN(0, 0));
  BN.ONE = Object.freeze(new BN(1, 0));

  global.BN = BN;
})(window || globalThis);
