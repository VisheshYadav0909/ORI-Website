from flask import Flask

app = Flask(__name__, static_folder="../site", static_url_path="")

name = "vishesh"

@app.route("/greeting")
def greeting():
    return f"hii {name},im ORI, your personal AI agent."

@app.route("/about")
def about():
    return "hii,im ORI, made by vishesh yadav"

@app.route("/mood")
def mood():
    return "curious to know more"

@app.route("/hello/<name>")
def hello(name):
    return f"hi {name}"

@app.route("/")
def home():
    return app.send_static_file("index.html")

app.run(port=5000, debug=True)
