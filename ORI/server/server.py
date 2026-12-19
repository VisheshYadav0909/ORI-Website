from datetime import datetime
from flask import Flask

app = Flask(__name__, static_folder="../site", static_url_path="")

name = "vishesh"
def time_greeting():
    hour = datetime.now().hour
    if hour<5:
        return "good night"
    elif hour<12:
        return "good morning"
    elif hour<17:
        return "good afternoon"
    elif hour<21:
        return "good evening"
    else:
        return"good night"

@app.route("/greeting")
def greeting():
    return f"{time_greeting()}, {name} ,im ORI, your personal AI agent."

@app.route("/about")
def about():
    return "hii,im ORI, made by vishesh yadav"

def mood_now():
    hour = datetime.now().hour
    if hour<5:
        return "sleepy"
    elif hour<12:
        return "energetic"
    elif hour<17:
        return "focused"
    else:
        return "calm"
    
@app.route("/mood")
def mood():
    return mood_now()

@app.route("/hello/<name>")
def hello(name):
    return f"{time_greeting()}, {name}"

@app.route("/")
def home():
    return app.send_static_file("index.html")



app.run(port=5000, debug=True)
