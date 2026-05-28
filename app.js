const videoElement = document.getElementById('videoElement');
const canvasElement = document.getElementById('canvasElement');
const canvasCtx = canvasElement.getContext('2d');
const startButton = document.getElementById('startButton');
const statusText = document.getElementById('status');
const effectSelect = document.getElementById('effectSelect');
const efekMenuContainer = document.getElementById('efekMenuContainer');

let audioContext;
let microphone;

// ==========================================
// SISTEM AUDIO (TIDAK ADA PERUBAHAN)
// ==========================================
async function setupAudio() {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } 
        });
        microphone = audioContext.createMediaStreamSource(stream);

        // JALUR 0: SUARA NORMAL
        const normalGain = audioContext.createGain();
        normalGain.gain.value = 1;
        microphone.connect(normalGain);
        normalGain.connect(audioContext.destination);

        // JALUR 1: FILTER DJ
        const filterNode = audioContext.createBiquadFilter();
        filterNode.type = 'lowpass';
        filterNode.Q.value = 10;
        const filterOutputGain = audioContext.createGain();
        filterOutputGain.gain.value = 0;
        microphone.connect(filterNode);
        filterNode.connect(filterOutputGain);
        filterOutputGain.connect(audioContext.destination);

        // JALUR 2: KATEDRAL SMOOTH
        const convolverNode = audioContext.createConvolver();
        function createReverbBuffer() {
            const duration = 2.0; 
            const decay = 2.0; 
            const sampleRate = audioContext.sampleRate;
            const length = sampleRate * duration;
            const impulse = audioContext.createBuffer(2, length, sampleRate);
            for (let i = 0; i < length; i++) {
                const n = 1 - i / length;
                impulse.getChannelData(0)[i] = (Math.random() * 2 - 1) * Math.pow(n, decay);
                impulse.getChannelData(1)[i] = (Math.random() * 2 - 1) * Math.pow(n, decay);
            }
            return impulse;
        }
        convolverNode.buffer = createReverbBuffer();

        const reverbVolume = audioContext.createGain();
        reverbVolume.gain.value = 0.5; 
        const echoOutputGain = audioContext.createGain();
        echoOutputGain.gain.value = 0;
        
        microphone.connect(convolverNode);
        convolverNode.connect(reverbVolume);
        reverbVolume.connect(echoOutputGain);
        microphone.connect(echoOutputGain); 
        echoOutputGain.connect(audioContext.destination);

        // JALUR 3: TREMOLO
        const tremoloNode = audioContext.createGain();
        tremoloNode.gain.value = 0.5;
        const lfo = audioContext.createOscillator();
        const lfoGain = audioContext.createGain();
        lfo.type = 'sine';
        lfoGain.gain.value = 0.5;
        lfo.connect(lfoGain);
        lfoGain.connect(tremoloNode.gain);
        lfo.start();
        
        const tremoloOutputGain = audioContext.createGain();
        tremoloOutputGain.gain.value = 0;
        microphone.connect(tremoloNode);
        tremoloNode.connect(tremoloOutputGain);
        tremoloOutputGain.connect(audioContext.destination);

        // JALUR 4: ROBOT + GEMA
        const tinCanFilter = audioContext.createBiquadFilter();
        tinCanFilter.type = 'bandpass';
        tinCanFilter.frequency.value = 1000;
        tinCanFilter.Q.value = 1.5;

        const robotGain = audioContext.createGain();
        robotGain.gain.value = 0; 
        const robotOsc = audioContext.createOscillator();
        robotOsc.type = 'sine'; 
        robotOsc.frequency.value = 30; 
        robotOsc.start();
        robotOsc.connect(robotGain.gain);

        const robotDelay = audioContext.createDelay(1.0);
        robotDelay.delayTime.value = 0.15; 
        const robotFeedback = audioContext.createGain();
        robotFeedback.gain.value = 0.3; 

        microphone.connect(tinCanFilter);
        tinCanFilter.connect(robotGain);
        robotGain.connect(robotDelay);
        robotDelay.connect(robotFeedback);
        robotFeedback.connect(robotDelay);

        const robotOutputGain = audioContext.createGain();
        robotOutputGain.gain.value = 0;
        
        robotGain.connect(robotOutputGain);
        robotDelay.connect(robotOutputGain);
        robotOutputGain.connect(audioContext.destination);


        // --- LOGIKA PERGANTIAN EFEK ---
        window.toggleAudioEffect = function(active, yPosition = 0.5) {
            const pilihanEfek = effectSelect.value; 

            if (active) {
                normalGain.gain.value = 0; 
                
                if (pilihanEfek === 'filter') {
                    filterOutputGain.gain.value = 1;
                    echoOutputGain.gain.value = 0;
                    tremoloOutputGain.gain.value = 0;
                    robotOutputGain.gain.value = 0;
                    filterNode.frequency.value = 300 + ((1.0 - yPosition) * 2700);
                } 
                else if (pilihanEfek === 'echo') {
                    filterOutputGain.gain.value = 0;
                    echoOutputGain.gain.value = 1;
                    tremoloOutputGain.gain.value = 0;
                    robotOutputGain.gain.value = 0;
                    reverbVolume.gain.value = 0.1 + ((1.0 - yPosition) * 1.5);
                } 
                else if (pilihanEfek === 'tremolo') {
                    filterOutputGain.gain.value = 0;
                    echoOutputGain.gain.value = 0;
                    tremoloOutputGain.gain.value = 1;
                    robotOutputGain.gain.value = 0;
                    lfo.frequency.value = 2 + ((1.0 - yPosition) * 13);
                }
                else if (pilihanEfek === 'robot_echo') {
                    filterOutputGain.gain.value = 0;
                    echoOutputGain.gain.value = 0;
                    tremoloOutputGain.gain.value = 0;
                    robotOutputGain.gain.value = 1;
                    robotOsc.frequency.value = 10 + ((1.0 - yPosition) * 40);
                }
            } else {
                normalGain.gain.value = 1;
                filterOutputGain.gain.value = 0;
                echoOutputGain.gain.value = 0;
                tremoloOutputGain.gain.value = 0;
                robotOutputGain.gain.value = 0;
            }
        };

        statusText.innerText = "SISTEM AKTIF // INPUT AUDIO DITERIMA";
        statusText.style.color = "#ffffff";
        statusText.style.textShadow = "0 0 10px #ffffff";
        efekMenuContainer.style.display = "block"; 

    } catch (err) {
        statusText.innerText = "ERROR // MIKROFON TIDAK TERDETEKSI";
        statusText.style.color = "#ff003c";
    }
}

// ==========================================
// SISTEM DETEKSI TANGAN AI
// ==========================================
function isFist(landmarks) {
    const indexFolded = landmarks[8].y > landmarks[6].y;
    const middleFolded = landmarks[12].y > landmarks[10].y;
    const ringFolded = landmarks[16].y > landmarks[14].y;
    const pinkyFolded = landmarks[20].y > landmarks[18].y;
    return indexFolded && middleFolded && ringFolded && pinkyFolded;
}

function onResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const tanganMengepal = isFist(landmarks);
        const posisiY = landmarks[0].y;

        if (window.toggleAudioEffect) {
            window.toggleAudioEffect(tanganMengepal, posisiY);
        }

        // --- EFEK VISUAL TANGAN FUTURISTIK ---
        for (let i = 0; i < landmarks.length; i++) {
            const x = landmarks[i].x * canvasElement.width;
            const y = landmarks[i].y * canvasElement.height;
            
            canvasCtx.beginPath();
            canvasCtx.arc(x, y, 6, 0, 2 * Math.PI);
            
            // Memberikan efek bersinar (glow) pada titik-titik tangan
            canvasCtx.shadowBlur = 15;
            if (tanganMengepal) {
                // Saat mengepal: Putih bersinar terang
                canvasCtx.fillStyle = "#ffffff";
                canvasCtx.shadowColor = "#ffffff";
            } else {
                // Saat terbuka: Biru neon bersinar
                canvasCtx.fillStyle = "#00f3ff";
                canvasCtx.shadowColor = "#00f3ff";
            }
            
            canvasCtx.fill();
        }
    } else {
        if (window.toggleAudioEffect) {
            window.toggleAudioEffect(false);
        }
    }
    canvasCtx.restore();
}

const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});
hands.setOptions({
    maxNumHands: 1, 
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});
hands.onResults(onResults);

// ==========================================
// MEMULAI APLIKASI
// ==========================================
startButton.addEventListener('click', () => {
    statusText.innerText = "MEMUAT MODUL AI // HARAP TUNGGU...";
    canvasElement.width = videoElement.clientWidth;
    canvasElement.height = videoElement.clientHeight;

    setupAudio();

    const camera = new Camera(videoElement, {
        onFrame: async () => {
            await hands.send({image: videoElement});
        },
        width: 640,
        height: 480
    });
    camera.start();

    startButton.style.display = "none";
});