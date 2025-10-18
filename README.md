# ⚙️ Restoring Division Simulator

A fully interactive, step-by-step **Restoring Division Algorithm Visualizer** built with **React + JavaScript**.  
This project simulates the **binary division process** used in computer architecture (COA) — showing how the **Accumulator (A)**, **Quotient (Q)**, and **Divisor (M)** registers update at each clock cycle.

## 🚀 Features

### 💻 Core Simulation
- Implements **Restoring Division Algorithm** (hardware-style binary division)
- Step-by-step execution with **Shift → Subtract → Restore → Set Q-bit** visualization
- Handles edge cases:
  - Division by zero
  - Dividend smaller than divisor
  - Negative numbers (optional support planned)

### 🧠 Register Visualization
- Real-time digital display of:
  - **A (Accumulator)**
  - **Q (Dividend/Quotient)**
  - **M (Divisor)**
- Binary LEDs-style visualization  
- Animated transitions for:
  - Shift Left
  - Subtract
  - Restore
  - Bit update in Q register

### 🎨 Modern Web UI
- Futuristic **dark mode** interface with glowing highlights  
- Animated transitions using CSS  
- Fully **responsive** design — looks great on all devices  
- Separate panels for inputs, registers, and final results  

### 🎛 Controls & Interaction
- ▶️ **Run/Pause** — start or stop the simulation
- ⏭ **Step** — go cycle-by-cycle manually
- 🔁 **Reset** — clear everything instantly
- ⚡ **Speed Control Slider** — adjust delay between cycles
- ⌨️ **Keyboard Shortcuts**  
  - `Enter` → Run/Pause  
  - `Space` → Step  
  - `Esc` → Reset  

### 🔊 Optional Sound Effects
- Subtle **tick sound** on each clock cycle using Web Audio API  
- Makes it feel like a real hardware simulator 😏  

---

## 🧩 Tech Stack

| Component | Technology |
|------------|-------------|
| Frontend | React.js + TailwindCSS |
| Logic | Vanilla JavaScript |
| Visualization | CSS Animations + Dynamic DOM Rendering |
| Sound | Web Audio API |
| Hosting | GitHub Pages / Localhost |

---

## 🧰 Installation & Setup

### 1️⃣ Clone the Repository
```bash
git clone https://github.com/<your-username>/restoring-division-simulator.git
cd restoring-division-simulator
