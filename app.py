from flask import Flask, render_template, Response, jsonify
import cv2
from ultralytics import YOLO
import threading
import webbrowser
import pyttsx3

app = Flask(__name__)

# ------------------ LOAD MODEL ------------------
model = YOLO("best_currency_v2.pt")

# ------------------ CAMERA ------------------
camera = cv2.VideoCapture(0)
camera.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

# ------------------ GLOBAL ------------------
latest_notes = []
last_spoken = ""
engine = pyttsx3.init()
engine.setProperty('rate', 170)

# ------------------ NUMBER TO HINDI (FIXED) ------------------
def number_to_hindi(num):

    ones = ["", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ"]
    tens_words = ["", "दस", "बीस", "तीस", "चालीस", "पचास", "साठ", "सत्तर", "अस्सी", "नब्बे"]

    if num < 10:
        return ones[num]

    if num < 100:
        t = num // 10
        o = num % 10
        return (tens_words[t] + " " + ones[o]).strip()

    if num < 1000:
        h = num // 100
        remainder = num % 100

        if remainder == 0:
            return ones[h] + " सौ"
        else:
            return ones[h] + " सौ " + number_to_hindi(remainder)

    # 🔥 IMPORTANT: NEVER RETURN ENGLISH
    return str(num)  # fallback only if >1000
# ------------------ SET VOICE ------------------
def set_voice(lang):
    voices = engine.getProperty('voices')

    for v in voices:
        vid = v.id.lower()

        if lang == "hi-IN" and ("hi" in vid or "hindi" in vid):
            engine.setProperty('voice', v.id)
            return

        elif lang == "en-IN" and ("en" in vid):
            engine.setProperty('voice', v.id)
            return

    engine.setProperty('voice', voices[0].id)

# ------------------ SPEAK ------------------
def speak(text):
    engine.stop()
    engine.say(text)
    engine.runAndWait()

# ------------------ GENERATE SPEECH ------------------
def generate_speech(notes, total, lang):

    note_text = []

    for n in notes:
        if lang == "hi-IN":
            note_text.append(f"{number_to_hindi(n)} रुपये का नोट")
        else:
            note_text.append(f"{n} rupees note")

    join_word = "and"
    if lang == "hi-IN":
        join_word = "और"

    notes_sentence = f" {join_word} ".join(note_text)

    if lang == "hi-IN":
        total_hindi = number_to_hindi(total)
        return f"{notes_sentence}. कुल {total_hindi} रुपये"
    else:
        return f"{notes_sentence}. Total {total} rupees"

# ------------------ FRAME GENERATOR ------------------
def generate_frames():
    global latest_notes, last_spoken

    current_lang = "hi-IN"   # default Hindi
    set_voice(current_lang)

    while True:
        success, frame = camera.read()
        if not success:
            break

        results = model(frame, conf=0.70, iou=0.5)

        detected_notes = []

        for r in results:
            if r.boxes is None:
                continue

            for box in r.boxes:
                cls = int(box.cls[0])
                label = model.names[cls]
                detected_notes.append(label)

        latest_notes = detected_notes.copy()

        if detected_notes:
            notes_int = list(map(int, detected_notes))
            key = ",".join(sorted(map(str, notes_int)))

            if key != last_spoken:
                last_spoken = key

                total = sum(notes_int)
                speech_text = generate_speech(notes_int, total, current_lang)

                threading.Thread(target=speak, args=(speech_text,)).start()

        annotated = results[0].plot()
        ret, buffer = cv2.imencode(".jpg", annotated)
        frame_bytes = buffer.tobytes()

        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n\r\n" + frame_bytes + b"\r\n"
        )

# ------------------ ROUTES ------------------
@app.route("/")
def index():
    return render_template("index.html")

@app.route("/video_feed")
def video_feed():
    return Response(
        generate_frames(),
        mimetype="multipart/x-mixed-replace; boundary=frame",
    )

@app.route("/get_notes")
def get_notes():
    return jsonify({"notes": latest_notes})

# ------------------ AUTO OPEN ------------------
def open_browser():
    webbrowser.open("http://127.0.0.1:5000/")

# ------------------ MAIN ------------------
if __name__ == "__main__":
    threading.Timer(1, open_browser).start()
    app.run(host="0.0.0.0", port=5000, debug=False)