// State variables
let timeLeft = 0;
let initialTime = 0;
let timerInterval = null;
let steamInterval = null;
let isRunning = false;
let currentStage = 'idle';

// DOM Elements
const timeDisplay = document.getElementById('time-left');
const progressFill = document.getElementById('progress-fill');
const statusMessage = document.getElementById('status-message');
const moodEmoji = document.getElementById('mood-emoji');
const startPauseBtn = document.getElementById('start-pause-btn');
const resetBtn = document.getElementById('reset-btn');
const presetBtns = document.querySelectorAll('.preset-btn');
const themeToggle = document.getElementById('theme-toggle');
const eggCharacter = document.getElementById('egg-character');
const steamContainer = document.getElementById('steam-container');

// Audio setup
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let audioInitialized = false;

function initAudio() {
    if (!audioInitialized) {
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        audioInitialized = true;
    }
}

function playBeep(frequency, type, duration, vol = 0.1) {
    if (!audioInitialized) return;
    try {
        const oscillator = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();

        oscillator.type = type;
        oscillator.frequency.value = frequency;

        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);

        oscillator.start();
        gainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
        oscillator.stop(audioCtx.currentTime + duration);
    } catch (e) {
        console.warn("Audio not supported or blocked");
    }
}

function playTick() { playBeep(800, 'square', 0.05, 0.05); }
function playPop() { playBeep(300, 'sine', 0.1, 0.2); setTimeout(() => playBeep(450, 'sine', 0.15, 0.2), 100); }
function playTada() {
    playBeep(440, 'square', 0.1, 0.2);
    setTimeout(() => playBeep(554, 'square', 0.1, 0.2), 100);
    setTimeout(() => playBeep(659, 'square', 0.3, 0.2), 200);
}

// Preset logic
presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        initAudio();
        if (!isRunning) {
            const mins = parseInt(btn.getAttribute('data-time'));
            setTime(mins * 60);
            playTick();
        }
    });
});

function setTime(seconds) {
    timeLeft = seconds;
    initialTime = seconds;
    updateDisplay();
    progressFill.style.width = '0%';
    setEggState('idle');
    currentStage = 'idle';
    updateMessage(seconds > 0 ? `Ready to cook! (${seconds / 60}m)` : 'Ready to cook!');
    moodEmoji.textContent = '😐';
    eggCharacter.style.transform = '';
    eggCharacter.style.zIndex = '';
}

function updateDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    timeDisplay.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Controls
startPauseBtn.addEventListener('click', () => {
    initAudio();
    if (timeLeft === 0 && !isRunning) return;

    if (isRunning) {
        pauseTimer();
        playTick();
    } else {
        startTimer();
        playTick();
    }
});

resetBtn.addEventListener('click', () => {
    initAudio();
    pauseTimer();
    setTime(0);
    playTick();
});

function startTimer() {
    isRunning = true;
    startPauseBtn.textContent = 'Pause';
    startPauseBtn.classList.remove('primary-btn');
    startPauseBtn.style.backgroundColor = 'var(--btn-color)';

    setEggState('cooking');
    updateMessage('Getting warm...');

    timerInterval = setInterval(() => {
        timeLeft--;
        updateDisplay();
        updateProgress();
        playTick();

        if (timeLeft <= 0) {
            finishTimer();
        }
    }, 1000);

    createSteam();
}

function pauseTimer() {
    isRunning = false;
    startPauseBtn.textContent = 'Start';
    startPauseBtn.classList.add('primary-btn');
    startPauseBtn.style.backgroundColor = '';
    clearInterval(timerInterval);
    setEggState('idle');
    stopSteam();
}

function finishTimer() {
    pauseTimer();
    timeLeft = 0;
    updateDisplay();
    progressFill.style.width = '100%';
    playTada();

    // Jump out of pan animation
    eggCharacter.style.transition = 'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    eggCharacter.style.transform = 'translateY(-150px) scale(1.2)';
    eggCharacter.style.zIndex = '50';

    // Determine final stage based on original duration
    let finalStage = 'cracked';
    if (initialTime >= 15 * 60) finalStage = 'cooked';
    else if (initialTime >= 10 * 60) finalStage = 'poached';
    else if (initialTime >= 5 * 60) finalStage = 'cracked';

    setTimeout(() => {
        eggCharacter.className = `egg ${finalStage}`; // remove cooking/idle
        currentStage = finalStage;

        const endMessages = {
            'cracked': 'Soft & runny!',
            'poached': 'Perfectly poached!',
            'cooked': 'Perfectly cooked!'
        };
        updateMessage(endMessages[finalStage] || 'Perfectly cooked!');
        moodEmoji.textContent = '😄';
        createConfetti();
    }, 500);
}

function updateProgress() {
    if (initialTime === 0) return;
    const elapsed = initialTime - timeLeft;
    const percentage = (elapsed / initialTime) * 100;
    progressFill.style.width = `${percentage}%`;

    const elapsedMins = elapsed / 60;

    // Evaluate milestones
    if (elapsedMins >= 15 && currentStage !== 'cooked' && initialTime >= 15 * 60) {
        setEggStage('cooked', 'Looking perfect...', '😍');
    } else if (elapsedMins >= 10 && currentStage !== 'poached' && currentStage !== 'cooked' && initialTime >= 10 * 60) {
        setEggStage('poached', 'Getting firm...', '😊');
    } else if (elapsedMins >= 5 && currentStage !== 'cracked' && currentStage !== 'poached' && currentStage !== 'cooked' && initialTime >= 5 * 60) {
        setEggStage('cracked', 'Getting soft...', '🙂');
    }
}

function setEggStage(stage, msg, emoji) {
    currentStage = stage;
    playPop();
    eggCharacter.className = `egg cooking ${stage}`;
    updateMessage(msg);
    moodEmoji.textContent = emoji;
    createConfetti(10); // Small pop effect
}

function setEggState(state) {
    // state is 'idle' or 'cooking'
    eggCharacter.className = `egg ${state} ${currentStage === 'idle' ? '' : currentStage}`;
}

function updateMessage(msg) {
    statusMessage.textContent = msg;
}

// Particle Effects
function createSteam() {
    steamInterval = setInterval(() => {
        if (!isRunning) return;
        const steam = document.createElement('div');
        steam.className = 'steam-particle';
        // Randomize horizontal position around the egg
        steam.style.left = `${Math.random() * 80 + 20}px`;
        steamContainer.appendChild(steam);

        setTimeout(() => steam.remove(), 1500);
    }, 300);
}

function stopSteam() {
    clearInterval(steamInterval);
}

function createConfetti(amount = 40) {
    const container = document.querySelector('.app-container');
    const colors = ['#ffb74d', '#ffca28', '#ef9a9a', '#81c784', '#64b5f6'];

    for (let i = 0; i < amount; i++) {
        const conf = document.createElement('div');
        conf.className = 'confetti';
        // Start from center of app
        conf.style.left = '50%';
        conf.style.top = '40%';
        conf.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];

        const angle = Math.random() * Math.PI * 2;
        const velocity = 50 + Math.random() * 150;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity;

        conf.style.setProperty('--tx', `${tx}px`);
        conf.style.setProperty('--ty', `${ty}px`);

        container.appendChild(conf);

        setTimeout(() => conf.remove(), 1000);
    }
}

// Theme toggling
themeToggle.addEventListener('click', () => {
    initAudio();
    document.body.classList.toggle('theme-night');
    document.body.classList.toggle('theme-day');
    if (document.body.classList.contains('theme-night')) {
        themeToggle.textContent = '☀️';
    } else {
        themeToggle.textContent = '🌙';
    }
    playTick();
});

// Initialize
setTime(0);
