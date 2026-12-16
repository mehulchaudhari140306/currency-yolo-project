let selectedVoice = null;
let lastSpoken = "";
let lastDetected = "";
let stableCount = 0;

/* ------------------ LOAD VOICE ------------------ */
function loadVoices() {
    let voices = speechSynthesis.getVoices();

    selectedVoice =
        voices.find(v => v.lang === "en-IN") ||
        voices.find(v => v.lang === "en-US") ||
        voices[0];
}

speechSynthesis.onvoiceschanged = loadVoices;

/* ------------------ SPEAK FUNCTION ------------------ */
function speak(text, callback = null) {
    window.speechSynthesis.cancel();

    let speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-IN";
    speech.rate = 1;

    if (selectedVoice) speech.voice = selectedVoice;

    speech.onend = () => {
        if (callback) callback();
    };

    window.speechSynthesis.speak(speech);
}

/* ------------------ START DETECTION ------------------ */
function startDetection() {

    setInterval(() => {

        fetch("/get_notes")
        .then(res => res.json())
        .then(data => {

            if (!data.notes || data.notes.length === 0) {
                stableCount = 0;

                let msg = "No currency detected";

                if (lastSpoken !== msg) {
                    lastSpoken = msg;
                    speak(msg);
                }
                return;
            }

            let counts = {};
            let total = 0;

            data.notes.forEach(n => {
                counts[n] = (counts[n] || 0) + 1;
                total += parseInt(n);
            });

            let parts = [];

            for (let note in counts) {
                let qty = counts[note];

                parts.push(
                    qty === 1
                        ? `${note} rupee note`
                        : `${qty} ${note} rupee notes`
                );
            }

            let sentence =
                parts.join(" and ") +
                `. Total is ${total} rupees`;

            if (sentence === lastDetected) {
                stableCount++;
            } else {
                stableCount = 0;
                lastDetected = sentence;
            }

            // 🔥 Speak only when stable (fix repeated speaking)
            if (stableCount >= 2 && sentence !== lastSpoken) {
                lastSpoken = sentence;
                speak(sentence);
            }

        });

    }, 1200); // 🔥 Slight delay to reduce spam

}

/* ------------------ START APP ------------------ */
function startApp() {
    loadVoices();

    setTimeout(() => {
        speak("Currency detection started", startDetection);
    }, 500);
}

startApp();
