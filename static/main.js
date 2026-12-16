// ------------------ GLOBAL ------------------
let currentLanguage = "en-IN"; // Default English
let lastSpokenKey = "";
let detectionStarted = false;

let voices = [];

// ------------------ LOAD VOICES ------------------
function loadVoices(){
    voices = speechSynthesis.getVoices();
    console.log("Voices:", voices);
}
speechSynthesis.onvoiceschanged = loadVoices;

// ------------------ NUMBER TO HINDI ------------------
function numberToHindi(num){

    const words = {
        0:"शून्य",1:"एक",2:"दो",3:"तीन",4:"चार",5:"पांच",6:"छह",7:"सात",8:"आठ",9:"नौ",
        10:"दस",11:"ग्यारह",12:"बारह",13:"तेरह",14:"चौदह",15:"पंद्रह",16:"सोलह",17:"सत्रह",18:"अठारह",19:"उन्नीस",
        20:"बीस",30:"तीस",40:"चालीस",50:"पचास",60:"साठ",70:"सत्तर",80:"अस्सी",90:"नब्बे",
        100:"सौ",200:"दो सौ",500:"पांच सौ",2000:"दो हजार"
    };

    if(words[num]) return words[num];

    if(num < 100){
        let tens = Math.floor(num/10)*10;
        let ones = num%10;
        return `${words[tens]} ${words[ones]}`;
    }

    return num;
}

// ------------------ SPEAK (FIXED) ------------------
function speak(text){

    speechSynthesis.cancel(); // 🔥 reset engine

    setTimeout(() => {

        const utterance = new SpeechSynthesisUtterance(text);

        let selectedVoice = null;

        if(currentLanguage === "hi-IN"){
            selectedVoice = voices.find(v => v.lang.includes("hi"));
        }
        else if(currentLanguage === "mr-IN"){
            selectedVoice = voices.find(v => v.lang.includes("mr"));
        }
        else{
            selectedVoice = voices.find(v => v.lang.includes("en"));
        }

        if(!selectedVoice && voices.length > 0){
            selectedVoice = voices[0];
        }

        if(selectedVoice){
            utterance.voice = selectedVoice;
            utterance.lang = selectedVoice.lang;
        }

        // 🔥 trick to force repeat speech
        utterance.text = text + " ";

        speechSynthesis.speak(utterance);

    }, 100);
}

// ------------------ TAP LANGUAGE SWITCH ------------------
let tapCount = 0;
let tapTimer = null;

function handleTap(){

    tapCount++;

    clearTimeout(tapTimer);

    tapTimer = setTimeout(() => {

        if(tapCount === 1){
            currentLanguage = "hi-IN";
            speak("आपने हिंदी चुनी है");
        }
        else if(tapCount === 2){
            currentLanguage = "mr-IN";
            speak("तुम्ही मराठी निवडली आहे");
        }
        else{
            currentLanguage = "en-IN";
            speak("English selected");
        }

        tapCount = 0;

    }, 300);
}

// ------------------ GENERATE SPEECH ------------------
function generateSpeech(notes, total){

    let noteText = notes.map(n => {

        if(currentLanguage === "hi-IN")
            return `${numberToHindi(n)} रुपये का नोट`;

        if(currentLanguage === "mr-IN")
            return `${n} रुपयांची नोट`;

        return `${n} rupees note`;
    });

    let joinWord = "and";
    if(currentLanguage === "hi-IN") joinWord = "और";
    if(currentLanguage === "mr-IN") joinWord = "आणि";

    let notesSentence = noteText.join(` ${joinWord} `);

    if(currentLanguage === "hi-IN")
        return `${notesSentence}. कुल ${numberToHindi(total)} रुपये`;

    if(currentLanguage === "mr-IN")
        return `${notesSentence}. एकूण ${total} रुपये`;

    return `${notesSentence}. Total ${total} rupees`;
}

// ------------------ CHECK NOTES ------------------
function checkNotes(){

    fetch("/get_notes")
    .then(res => res.json())
    .then(data => {

        if(!data.notes || data.notes.length === 0){
            lastSpokenKey = "";
            return;
        }

        let notes = data.notes.map(n => parseInt(n)).sort((a,b)=>a-b);
        let key = notes.join(",");

        // prevent unnecessary repeat
        if(key === lastSpokenKey) return;

        lastSpokenKey = key;

        let total = notes.reduce((s,n)=>s+n,0);

        speak(generateSpeech(notes,total));
    })
    .catch(err => console.log(err));
}

// ------------------ START DETECTION ------------------
function startDetection(){

    if(detectionStarted) return;

    detectionStarted = true;

    setInterval(checkNotes, 500);
}

// ------------------ INIT ------------------
window.onload = function(){

    loadVoices();

    // unlock audio (important for mobile)
    document.addEventListener("click", () => {
        speechSynthesis.speak(new SpeechSynthesisUtterance(""));
    });

    document.addEventListener("click", handleTap);

    setTimeout(() => {

        loadVoices();

        speak("Default language is English. Tap once for Hindi. Tap twice for Marathi. Tap three times for English.");

        startDetection();

    }, 1200);
};
