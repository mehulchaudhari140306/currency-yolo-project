const video = document.getElementById("video");

let selectedVoice = null;
let lastSpoken = "";
let lastDetected = "";
let stableCount = 0;

/* ------------------ NUMBER TO HINDI WORDS ------------------ */
function numberToHindi(num) {
    const words = {
        0: "", 1: "एक", 2: "दो", 3: "तीन", 4: "चार", 5: "पांच",
        6: "छह", 7: "सात", 8: "आठ", 9: "नौ", 10: "दस",
        20: "बीस", 30: "तीस", 40: "चालीस", 50: "पचास",
        60: "साठ", 70: "सत्तर", 80: "अस्सी", 90: "नब्बे",
        100: "सौ", 200: "दो सौ", 500: "पांच सौ"
    };

    return words[num] || num;
}

/* ------------------ LOAD HINDI VOICE ------------------ */
function loadVoices() {
    let voices = speechSynthesis.getVoices();

    selectedVoice =
        voices.find(v => v.lang === "hi-IN") ||
        voices.find(v => v.lang.startsWith("hi")) ||
        voices[0];
}

speechSynthesis.onvoiceschanged = loadVoices;

/* ------------------ SPEAK FUNCTION ------------------ */
function speak(text, callback = null) {
    window.speechSynthesis.cancel();

    let speech = new SpeechSynthesisUtterance(text);
    speech.lang = "hi-IN";
    speech.rate = 1;

    if (selectedVoice) speech.voice = selectedVoice;

    speech.onend = () => {
        if (callback) callback(); // ensures no interruption
    };

    window.speechSynthesis.speak(speech);
}

/* ------------------ DETECTION ------------------ */
function startDetection() {

    setInterval(() => {

        fetch("/get_notes")
        .then(res => res.json())
        .then(data => {

            // ❌ No detection
            if (!data.notes || data.notes.length === 0) {

                stableCount = 0;

                let msg = "कोई नोट नहीं मिला";

                if (lastSpoken !== msg) {
                    lastSpoken = msg;
                    speak(msg);
                }
                return;
            }

            // 📊 Count notes
            let counts = {};
            let total = 0;

            data.notes.forEach(n => {
                counts[n] = (counts[n] || 0) + 1;
                total += parseInt(n);
            });

            let parts = [];

            for (let note in counts) {
                let qty = counts[note];

                let noteWord = numberToHindi(parseInt(note));
                let qtyWord = numberToHindi(qty);

                parts.push(`${qtyWord} नोट ${noteWord} रुपये के`);
            }

            let totalWord = numberToHindi(total);

            let sentence =
                parts.join(" और ") +
                `। कुल ${totalWord} रुपये`;

            // 🧠 Stability check
            if (sentence === lastDetected) {
                stableCount++;
            } else {
                stableCount = 0;
                lastDetected = sentence;
            }

            // 🔊 Speak only if stable
            if (stableCount >= 2 && sentence !== lastSpoken) {
                lastSpoken = sentence;
                speak(sentence);
            }

        })
        .catch(err => console.log("Error:", err));

    }, 1000);
}

/* ------------------ START APP (FIXED FOR BUTTON) ------------------ */
function startApp() {
    loadVoices();

    setTimeout(() => {
        speak("करेंसी डिटेक्शन शुरू हो गया है", startDetection);
    }, 500);
}

// 🚀 AUTO RUN WHEN SCRIPT LOADS
startApp();
