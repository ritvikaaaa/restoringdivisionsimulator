import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, RotateCcw, Clock } from 'lucide-react';

const RestoringDivisionSimulator = () => {
  const [dividend, setDividend] = useState('25');
  const [divisor, setDivisor] = useState('7');
  const [steps, setSteps] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [speed, setSpeed] = useState(1000);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [registers, setRegisters] = useState({ A: '', Q: '', M: '' });
  const [highlightA, setHighlightA] = useState('');
  const [highlightQBit, setHighlightQBit] = useState(-1);
  const [cycle, setCycle] = useState(0);
  const [simulationComplete, setSimulationComplete] = useState(false);
  const intervalRef = useRef(null);
  const audioContextRef = useRef(null);
  const highlightTimeoutRef = useRef(null);

  // Initialize AudioContext once
  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, []);

  // Play tick sound with reusable context
  const playTick = () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      
      oscillator.start(ctx.currentTime);
      oscillator.stop(ctx.currentTime + 0.1);
    } catch (e) {
      // Silently fail if audio not supported
    }
  };

  // Perform division with proper step tracking
  const performDivision = (dividendVal, divisorVal) => {
    if (divisorVal === 0) {
      throw new Error('Division by zero!');
    }
    
    // Handle edge case: dividend < divisor
    if (dividendVal < divisorVal) {
      const n = Math.max(dividendVal.toString(2).length, divisorVal.toString(2).length);
      const toBinary = (num, len) => (num & ((1 << len) - 1)).toString(2).padStart(len, '0');
      
      return {
        steps: [{
          action: 'Initialize',
          A: toBinary(0, n),
          Q: toBinary(dividendVal, n),
          M: toBinary(divisorVal, n),
          status: 'init',
          cycle: 0,
          description: `${dividendVal} < ${divisorVal}: Quotient = 0, Remainder = ${dividendVal}`
        }],
        result: {
          quotient: toBinary(0, n),
          remainder: toBinary(dividendVal, n),
          quotientDec: 0,
          remainderDec: dividendVal
        }
      };
    }
    
    // Use n+1 bits for proper overflow handling in accumulator
    const n = Math.max(dividendVal.toString(2).length, divisorVal.toString(2).length);
    const registerBits = n + 1; // Extra bit for accumulator to handle overflow
    let A = 0;
    let Q = dividendVal;
    const M = divisorVal;
    const steps = [];
    let cycleCount = 0;
    
    // Proper n-bit binary conversion with masking
    const toBinary = (num, len) => {
      return (num & ((1 << len) - 1)).toString(2).padStart(len, '0');
    };
    
    steps.push({
      action: 'Initialize',
      A: toBinary(A, registerBits),
      Q: toBinary(Q, n),
      M: toBinary(M, n),
      status: 'init',
      cycle: cycleCount,
      subStep: 0,
      description: `Initialize: A = 0, Q = ${dividendVal} (${toBinary(Q, n)}₂), M = ${divisorVal} (${toBinary(M, n)}₂)`
    });
    
    for (let i = 0; i < n; i++) {
      cycleCount++;
      let subStep = 0;
      
      // Step 1: Shift left (A,Q)
      subStep++;
      const msbQ = (Q >> (n - 1)) & 1;
      const oldA = A;
      const oldQ = Q;
      A = ((A << 1) | msbQ) & ((1 << registerBits) - 1);
      Q = (Q << 1) & ((1 << n) - 1);
      
      steps.push({
        action: 'Shift Left',
        A: toBinary(A, registerBits),
        Q: toBinary(Q, n),
        M: toBinary(M, n),
        status: 'shift',
        cycle: cycleCount,
        subStep: subStep,
        highlightA: 'shift',
        description: `Cycle ${cycleCount}.${subStep}: Shift (A,Q) left. MSB(Q)=${msbQ} → LSB(A). A: ${toBinary(oldA, registerBits)}₂→${toBinary(A, registerBits)}₂, Q: ${toBinary(oldQ, n)}₂→${toBinary(Q, n)}₂`
      });
      
      // Step 2: Subtract M from A
      subStep++;
      const tempA = A - M;
      const isNegative = tempA < 0;
      
      steps.push({
        action: 'Subtract M from A',
        A: toBinary(isNegative ? A : tempA, registerBits),
        Q: toBinary(Q, n),
        M: toBinary(M, n),
        status: isNegative ? 'negative' : 'positive',
        cycle: cycleCount,
        subStep: subStep,
        highlightA: isNegative ? 'negative' : 'positive',
        tempValue: tempA,
        description: `Cycle ${cycleCount}.${subStep}: A - M = ${A} - ${M} = ${tempA} ${isNegative ? '(NEGATIVE ❌)' : '(POSITIVE ✓)'}`
      });
      
      // Step 3: Restore or Accept
      subStep++;
      if (isNegative) {
        // Restore A (keep old value), set Q[0] = 0
        // Q already has LSB = 0 from shift, so just keep it
        Q = Q & (~1);  // Explicitly clear LSB to ensure Q[0] = 0
        
        steps.push({
          action: 'Restore A & Set Q₀=0',
          A: toBinary(A, registerBits),
          Q: toBinary(Q, n),
          M: toBinary(M, n),
          status: 'restore',
          cycle: cycleCount,
          subStep: subStep,
          highlightA: 'restore',
          Q_bit: 0,
          Q_bit_index: n - 1,
          description: `Cycle ${cycleCount}.${subStep}: Negative result → Restore A=${A} (${toBinary(A, registerBits)}₂), Set Q[0]=0. Q=${toBinary(Q, n)}₂`
        });
      } else {
        // Accept subtraction, set Q[0] = 1
        A = tempA;
        Q = (Q & (~1)) | 1;  // Clear LSB first, then set to 1
        
        steps.push({
          action: 'Accept Result & Set Q₀=1',
          A: toBinary(A, registerBits),
          Q: toBinary(Q, n),
          M: toBinary(M, n),
          status: 'accept',
          cycle: cycleCount,
          subStep: subStep,
          highlightA: 'accept',
          Q_bit: 1,
          Q_bit_index: n - 1,
          description: `Cycle ${cycleCount}.${subStep}: Positive result → Accept A=${A} (${toBinary(A, registerBits)}₂), Set Q[0]=1. Q=${toBinary(Q, n)}₂`
        });
      }
    }
    
    // Final step
    steps.push({
      action: 'Complete',
      A: toBinary(A, registerBits),
      Q: toBinary(Q, n),
      M: toBinary(M, n),
      status: 'complete',
      cycle: cycleCount,
      subStep: 0,
      description: `✓ Division Complete! Quotient = ${Q} (${toBinary(Q, n)}₂), Remainder = ${A} (${toBinary(A, registerBits)}₂)`
    });
    
    return {
      steps,
      result: {
        quotient: toBinary(Q, n),
        remainder: toBinary(A, registerBits),
        quotientDec: Q,
        remainderDec: A
      }
    };
  };

  const startSimulation = () => {
    try {
      setError('');
      const divVal = parseFloat(dividend);
      const divisorVal = parseFloat(divisor);
      
      // Validate inputs
      if (isNaN(divVal) || isNaN(divisorVal)) {
        setError('Please enter valid numbers');
        return;
      }
      
      if (!Number.isInteger(divVal) || !Number.isInteger(divisorVal)) {
        setError('Please enter integers only');
        return;
      }
      
      if (divVal < 0 || divisorVal < 0) {
        setError('Please enter positive numbers');
        return;
      }
      
      if (divisorVal === 0) {
        setError('Divisor cannot be zero');
        return;
      }
      
      const simulation = performDivision(divVal, divisorVal);
      setSteps(simulation.steps);
      setResult(simulation.result);
      setCurrentStep(0);
      setSimulationComplete(false);
      setCycle(0);
      
      if (simulation.steps.length > 0) {
        const firstStep = simulation.steps[0];
        setRegisters({ A: firstStep.A, Q: firstStep.Q, M: firstStep.M });
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const reset = () => {
    setSteps([]);
    setCurrentStep(0);
    setIsRunning(false);
    setResult(null);
    setError('');
    setRegisters({ A: '', Q: '', M: '' });
    setHighlightA('');
    setHighlightQBit(-1);
    setCycle(0);
    setSimulationComplete(false);
    setSpeed(1000); // Reset speed to default
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
      highlightTimeoutRef.current = null;
    }
  };

  const clearHighlights = () => {
    setHighlightA('');
    setHighlightQBit(-1);
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      const nextStepIdx = currentStep + 1;
      setCurrentStep(nextStepIdx);
      const step = steps[nextStepIdx];
      setRegisters({ A: step.A, Q: step.Q, M: step.M });
      setCycle(step.cycle || 0);
      
      playTick();
      
      // Clear previous highlights
      clearHighlights();
      
      // Clear any existing timeout
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
      
      // Apply new highlights with slight delay for animation
      setTimeout(() => {
        if (step.highlightA) {
          setHighlightA(step.highlightA);
        }
        
        if (step.Q_bit_index !== undefined && step.Q_bit_index >= 0) {
          setHighlightQBit(step.Q_bit_index);
        }
      }, 50);
      
      // Clear highlights after animation (speed-dependent)
      highlightTimeoutRef.current = setTimeout(() => {
        clearHighlights();
      }, Math.min(speed * 0.7, 800));
      
      // Check if complete
      if (nextStepIdx === steps.length - 1) {
        setSimulationComplete(true);
        setIsRunning(false);
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      }
    } else {
      setIsRunning(false);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
  };

  const toggleRun = () => {
    if (steps.length === 0) {
      startSimulation();
      setTimeout(() => setIsRunning(true), 100);
    } else {
      setIsRunning(!isRunning);
    }
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key === 'Enter' && !isRunning && isInputValid()) {
        toggleRun();
      } else if (e.key === ' ' && steps.length > 0) {
        e.preventDefault();
        if (currentStep < steps.length - 1) {
          nextStep();
        }
      } else if (e.key === 'Escape') {
        reset();
      }
    };
    
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [isRunning, steps, currentStep]);

  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    if (isRunning && currentStep < steps.length - 1) {
      intervalRef.current = setInterval(() => {
        nextStep();
      }, speed);
    }
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning, currentStep, speed, steps.length]);

  const BitBox = ({ bit, highlight, label }) => (
    <div className={`bit-box ${highlight ? 'bit-highlight' : ''}`}>
      {bit}
    </div>
  );

  const Register = ({ label, value, highlight }) => (
    <div className="register">
      <div className="register-label">{label}</div>
      <div className={`register-bits ${highlight ? `highlight-${highlight}` : ''}`}>
        {value.split('').map((bit, i) => (
          <BitBox 
            key={i} 
            bit={bit} 
            highlight={label === 'Q' && highlightQBit === i ? true : false}
            label={label}
          />
        ))}
      </div>
    </div>
  );

  const isInputValid = () => {
    const divVal = parseFloat(dividend);
    const divisorVal = parseFloat(divisor);
    return !isNaN(divVal) && !isNaN(divisorVal) && 
           Number.isInteger(divVal) && Number.isInteger(divisorVal) &&
           divVal >= 0 && divisorVal > 0;
  };

  return (
    <div className="simulator">
      <style>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        .simulator {
          min-height: 100vh;
          background: linear-gradient(135deg, #0a0a0a 0%, #1a1a2e 100%);
          color: #fff;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          padding: 20px;
        }
        
        .header {
          text-align: center;
          margin-bottom: 30px;
        }
        
        .header h1 {
          font-size: 2.5rem;
          background: linear-gradient(90deg, #00d4ff, #00ff88);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          margin-bottom: 10px;
          filter: drop-shadow(0 0 30px rgba(0, 212, 255, 0.5));
        }
        
        .header p {
          color: #888;
          font-size: 0.9rem;
        }
        
        .input-section {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(0, 212, 255, 0.3);
          border-radius: 15px;
          padding: 20px;
          margin-bottom: 30px;
          max-width: 600px;
          margin-left: auto;
          margin-right: auto;
        }
        
        .input-row {
          display: flex;
          gap: 15px;
          margin-bottom: 15px;
        }
        
        .input-group {
          flex: 1;
        }
        
        .input-group label {
          display: block;
          margin-bottom: 8px;
          color: #00d4ff;
          font-size: 0.9rem;
          font-weight: 500;
        }
        
        .input-group input {
          width: 100%;
          padding: 12px;
          background: rgba(0, 0, 0, 0.5);
          border: 1px solid rgba(0, 212, 255, 0.5);
          border-radius: 8px;
          color: #fff;
          font-size: 1rem;
          transition: all 0.3s;
        }
        
        .input-group input:focus {
          outline: none;
          border-color: #00d4ff;
          box-shadow: 0 0 20px rgba(0, 212, 255, 0.3);
        }
        
        .controls {
          display: flex;
          gap: 10px;
          justify-content: center;
          flex-wrap: wrap;
        }
        
        .btn {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 24px;
          background: linear-gradient(135deg, #00d4ff, #00ff88);
          border: none;
          border-radius: 8px;
          color: #0a0a0a;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s;
          font-size: 0.9rem;
        }
        
        .btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 5px 20px rgba(0, 212, 255, 0.5);
        }
        
        .btn:active:not(:disabled) {
          transform: translateY(0);
        }
        
        .btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        
        .btn-secondary {
          background: rgba(255, 255, 255, 0.1);
          color: #fff;
        }
        
        .speed-control {
          margin-top: 15px;
          text-align: center;
        }
        
        .speed-control label {
          display: block;
          margin-bottom: 8px;
          color: #888;
          font-size: 0.85rem;
        }
        
        .speed-control input[type="range"] {
          width: 200px;
        }
        
        .keyboard-hint {
          margin-top: 10px;
          text-align: center;
          color: #666;
          font-size: 0.75rem;
        }
        
        .error {
          background: rgba(255, 0, 0, 0.2);
          border: 1px solid #ff0000;
          border-radius: 8px;
          padding: 12px;
          margin-top: 15px;
          color: #ff6b6b;
          text-align: center;
        }
        
        .cycle-counter {
          text-align: center;
          margin: 20px 0;
          padding: 15px;
          background: rgba(0, 212, 255, 0.1);
          border: 1px solid rgba(0, 212, 255, 0.3);
          border-radius: 10px;
          max-width: 300px;
          margin-left: auto;
          margin-right: auto;
        }
        
        .cycle-counter .icon {
          display: inline-block;
          margin-right: 10px;
          color: #00d4ff;
          vertical-align: middle;
        }
        
        .cycle-counter .count {
          font-size: 1.5rem;
          font-weight: 700;
          color: #00ff88;
        }
        
        .registers-container {
          max-width: 900px;
          margin: 30px auto;
        }
        
        .register {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(0, 212, 255, 0.3);
          border-radius: 15px;
          padding: 20px;
          margin-bottom: 20px;
          transition: all 0.3s;
        }
        
        .register-label {
          font-size: 1.2rem;
          font-weight: 600;
          margin-bottom: 15px;
          color: #00d4ff;
          text-align: center;
        }
        
        .register-bits {
          display: flex;
          gap: 8px;
          justify-content: center;
          flex-wrap: wrap;
          transition: all 0.3s;
        }
        
        .bit-box {
          width: 45px;
          height: 45px;
          background: rgba(0, 0, 0, 0.5);
          border: 2px solid #00d4ff;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          font-weight: 600;
          color: #00d4ff;
          box-shadow: 0 0 15px rgba(0, 212, 255, 0.3);
          transition: all 0.3s;
        }
        
        .bit-highlight {
          border-color: #00ff88 !important;
          color: #00ff88 !important;
          box-shadow: 0 0 30px rgba(0, 255, 136, 0.8) !important;
          animation: pulse-bit 0.8s ease-in-out;
          background: rgba(0, 255, 136, 0.2) !important;
        }
        
        @keyframes pulse-bit {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.2); }
        }
        
        .highlight-shift {
          animation: shift-glow 0.8s ease-in-out;
        }
        
        .highlight-negative {
          animation: flash-negative 0.8s ease-in-out;
        }
        
        .highlight-positive {
          animation: flash-positive 0.8s ease-in-out;
        }
        
        .highlight-restore {
          animation: flash-restore 0.8s ease-in-out;
        }
        
        .highlight-accept {
          animation: flash-accept 0.8s ease-in-out;
        }
        
        @keyframes shift-glow {
          0%, 100% { box-shadow: none; }
          50% { box-shadow: 0 0 30px rgba(138, 43, 226, 0.6); }
        }
        
        @keyframes flash-negative {
          0%, 100% { 
            border-color: rgba(0, 212, 255, 0.3);
          }
          50% { 
            border-color: rgba(255, 68, 68, 0.8);
            box-shadow: 0 0 40px rgba(255, 68, 68, 0.6);
          }
        }
        
        @keyframes flash-positive {
          0%, 100% { 
            border-color: rgba(0, 212, 255, 0.3);
          }
          50% { 
            border-color: rgba(65, 105, 225, 0.8);
            box-shadow: 0 0 40px rgba(65, 105, 225, 0.6);
          }
        }
        
        @keyframes flash-restore {
          0%, 100% { 
            border-color: rgba(0, 212, 255, 0.3);
          }
          50% { 
            border-color: rgba(255, 68, 68, 0.8);
            box-shadow: 0 0 40px rgba(255, 68, 68, 0.6);
            background: rgba(255, 68, 68, 0.1);
          }
        }
        
        @keyframes flash-accept {
          0%, 100% { 
            border-color: rgba(0, 212, 255, 0.3);
          }
          50% { 
            border-color: rgba(0, 255, 136, 0.8);
            box-shadow: 0 0 40px rgba(0, 255, 136, 0.6);
            background: rgba(0, 255, 136, 0.1);
          }
        }
        
        .step-info {
          max-width: 900px;
          margin: 30px auto;
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(0, 212, 255, 0.3);
          border-radius: 15px;
          padding: 20px;
        }
        
        .step-info h3 {
          color: #00d4ff;
          margin-bottom: 15px;
          font-size: 1.3rem;
        }
        
        .step-content {
          color: #ddd;
          line-height: 1.8;
          font-size: 1rem;
          font-family: 'Courier New', monospace;
        }
        
        .step-progress {
          margin-top: 15px;
          padding-top: 15px;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          color: #888;
          font-size: 0.9rem;
        }
        
        .results {
          max-width: 600px;
          margin: 30px auto;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
        }
        
        .result-card {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(0, 255, 136, 0.5);
          border-radius: 15px;
          padding: 25px;
          text-align: center;
          box-shadow: 0 0 30px rgba(0, 255, 136, 0.2);
          animation: result-appear 0.5s ease-out;
        }
        
        @keyframes result-appear {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        .result-card h3 {
          color: #00ff88;
          margin-bottom: 15px;
          font-size: 1.2rem;
        }
        
        .result-value {
          font-size: 2rem;
          font-weight: 700;
          color: #fff;
          margin-bottom: 10px;
        }
        
        .result-binary {
          color: #888;
          font-size: 0.9rem;
          font-family: 'Courier New', monospace;
        }
        
        @media (max-width: 768px) {
          .header h1 {
            font-size: 1.8rem;
          }
          
          .input-row {
            flex-direction: column;
          }
          
          .results {
            grid-template-columns: 1fr;
          }
          
          .bit-box {
            width: 35px;
            height: 35px;
            font-size: 1rem;
            gap: 5px;
          }
          
          .register-bits {
            gap: 5px;
          }
        }
      `}</style>

      <div className="header">
        <h1>⚡ Restoring Division Simulator</h1>
        <p>Visual Binary Division Algorithm with Step-by-Step Animation</p>
      </div>

      <div className="input-section">
        <div className="input-row">
          <div className="input-group">
            <label>Dividend</label>
            <input
              type="number"
              value={dividend}
              onChange={(e) => setDividend(e.target.value)}
              placeholder="Enter dividend"
              disabled={isRunning}
            />
          </div>
          <div className="input-group">
            <label>Divisor</label>
            <input
              type="number"
              value={divisor}
              onChange={(e) => setDivisor(e.target.value)}
              placeholder="Enter divisor"
              disabled={isRunning}
            />
          </div>
        </div>

        <div className="controls">
          <button 
            className="btn" 
            onClick={toggleRun}
            disabled={!isInputValid() || simulationComplete}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
            {isRunning ? 'Pause' : 'Run'}
          </button>
          <button 
            className="btn btn-secondary" 
            onClick={nextStep} 
            disabled={currentStep >= steps.length - 1 || isRunning}
          >
            <SkipForward size={18} />
            Step
          </button>
          <button className="btn btn-secondary" onClick={reset}>
            <RotateCcw size={18} />
            Reset
          </button>
        </div>

        <div className="speed-control">
          <label>Speed: {Math.round((2000 - speed) / 10)}ms delay</label>
          <input
            type="range"
            min="500"
            max="2000"
            step="100"
            value={speed}
            onChange={(e) => setSpeed(parseInt(e.target.value))}
            disabled={isRunning}
          />
        </div>

        <div className="keyboard-hint">
          💡 Keyboard: Enter (Run) | Space (Step) | Esc (Reset)
        </div>

        {error && <div className="error">⚠️ {error}</div>}
      </div>

      {cycle > 0 && (
        <div className="cycle-counter">
          <Clock className="icon" size={20} />
          <span>Cycle: </span>
          <span className="count">{cycle}</span>
        </div>
      )}

      {registers.A && (
        <div className="registers-container">
          <Register label="A (Accumulator)" value={registers.A} highlight={highlightA} />
          <Register label="Q (Dividend/Quotient)" value={registers.Q} />
          <Register label="M (Divisor)" value={registers.M} />
        </div>
      )}

      {steps.length > 0 && (
        <div className="step-info">
          <h3>Step {currentStep + 1}: {steps[currentStep].action}</h3>
          <div className="step-content">
            {steps[currentStep].description}
          </div>
          <div className="step-progress">
            Progress: {currentStep + 1} / {steps.length}
          </div>
          
          {currentStep > 0 && (
            <div className="step-history">
              <h4>Previous Steps:</h4>
              <div className="history-list">
                {steps.slice(0, currentStep).map((step, idx) => (
                  <div key={idx} className="history-item">
                    <span className="history-number">{idx + 1}.</span>
                    <span className="history-action">{step.action}</span>
                    <span className="history-desc">{step.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {result && simulationComplete && (
        <div className="results">
          <div className="result-card">
            <h3>✓ Quotient</h3>
            <div className="result-value">{result.quotientDec}</div>
            <div className="result-binary">{result.quotient}₂</div>
          </div>
          <div className="result-card">
            <h3>✓ Remainder</h3>
            <div className="result-value">{result.remainderDec}</div>
            <div className="result-binary">{result.remainder}₂</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RestoringDivisionSimulator;