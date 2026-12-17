import React, { useState } from 'react';
import { Calculator as CalcIcon, Delete, RotateCcw, Gem } from 'lucide-react';
import { soundEngine } from '../../utils/soundEffects';

export const RoomCalculator: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [equation, setEquation] = useState('');

  const handleDigit = (digit: string) => {
    soundEngine.playClick();
    if (display === '0') {
      setDisplay(digit);
    } else {
      setDisplay(display + digit);
    }
  };

  const handleOperator = (op: string) => {
    soundEngine.playClick();
    setEquation(`${display} ${op} `);
    setDisplay('0');
  };

  const handleClear = () => {
    soundEngine.playClick();
    setDisplay('0');
    setEquation('');
  };

  const handleDelete = () => {
    soundEngine.playClick();
    if (display.length > 1) {
      setDisplay(display.slice(0, -1));
    } else {
      setDisplay('0');
    }
  };

  const handleEqual = () => {
    soundEngine.playClick();
    try {
      const fullExpr = equation + display;
      // Sanitize input to basic math characters
      const sanitized = fullExpr.replace(/[^0-9+\-*/.]/g, '');
      // Evaluate basic arithmetic
      // eslint-disable-next-line no-eval
      const result = Function(`'use strict'; return (${sanitized})`)();
      setDisplay(String(Math.round(result * 100) / 100));
      setEquation('');
    } catch {
      setDisplay('Error');
      setEquation('');
    }
  };

  // Party preset shortcuts
  const handleSplitEight = () => {
    soundEngine.playClick();
    const val = parseFloat(display) || 0;
    setDisplay(String(Math.floor(val / 8)));
    setEquation(`${val} ÷ 8 seats = `);
  };

  const handleDiamondToCoins = () => {
    soundEngine.playClick();
    const val = parseFloat(display) || 0;
    setDisplay(String(Math.floor(val * 0.2)));
    setEquation(`${val} 💎 × 20% = `);
  };

  return (
    <div className="space-y-3">
      {/* Display */}
      <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-right font-mono shadow-inner">
        <div className="text-[10px] text-[#64748B] min-h-[14px] tabular-nums">{equation}</div>
        <div className="text-2xl font-bold text-[#0F172A] tracking-wider truncate tabular-nums">{display}</div>
      </div>

      {/* Preset Fast Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={handleSplitEight}
          className="py-1.5 px-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[10px] font-bold text-[#4F46E5] flex items-center justify-center space-x-1 transition active:scale-98 cursor-pointer"
        >
          <span>Split 8 Seats (÷8)</span>
        </button>
        <button
          onClick={handleDiamondToCoins}
          className="py-1.5 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[10px] font-bold text-[#0284C7] flex items-center justify-center space-x-1 transition active:scale-98 cursor-pointer"
        >
          <Gem className="w-3 h-3 text-[#0EA5E9]" />
          <span>20% Gift 💎</span>
        </button>
      </div>

      {/* Keypad Grid */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          onClick={handleClear}
          className="py-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#E11D48] font-bold text-xs active:scale-95 transition cursor-pointer"
        >
          AC
        </button>
        <button
          onClick={handleDelete}
          className="py-3 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[#475569] font-bold text-xs flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <Delete className="w-4 h-4" />
        </button>
        <button
          onClick={() => handleOperator('/')}
          className="py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] font-bold text-sm active:scale-95 transition cursor-pointer"
        >
          ÷
        </button>
        <button
          onClick={() => handleOperator('*')}
          className="py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] font-bold text-sm active:scale-95 transition cursor-pointer"
        >
          ×
        </button>

        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            onClick={() => handleDigit(d)}
            className="py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-sm active:scale-95 transition shadow-xs cursor-pointer tabular-nums"
          >
            {d}
          </button>
        ))}
        <button
          onClick={() => handleOperator('-')}
          className="py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] font-bold text-sm active:scale-95 transition cursor-pointer"
        >
          -
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            onClick={() => handleDigit(d)}
            className="py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-sm active:scale-95 transition shadow-xs cursor-pointer tabular-nums"
          >
            {d}
          </button>
        ))}
        <button
          onClick={() => handleOperator('+')}
          className="py-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4F46E5] font-bold text-sm active:scale-95 transition cursor-pointer"
        >
          +
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            onClick={() => handleDigit(d)}
            className="py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-sm active:scale-95 transition shadow-xs cursor-pointer tabular-nums"
          >
            {d}
          </button>
        ))}
        <button
          onClick={handleEqual}
          className="row-span-2 py-3 rounded-xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] text-white font-black text-lg active:scale-95 transition flex items-center justify-center shadow-md shadow-indigo-500/25 cursor-pointer"
        >
          =
        </button>

        <button
          onClick={() => handleDigit('0')}
          className="col-span-2 py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-sm active:scale-95 transition shadow-xs cursor-pointer tabular-nums"
        >
          0
        </button>
        <button
          onClick={() => handleDigit('.')}
          className="py-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] font-bold text-sm active:scale-95 transition shadow-xs cursor-pointer"
        >
          .
        </button>
      </div>
    </div>
  );
};
