from flask import Flask

app = Flask(__name__, static_folder="../site", static_url_path="")

@app.route("/greeting")
def greeting():
    return "hii,im ORI, your personal AI agent."

@app.route("/")
def home():
    return app.send_static_file("index.html")

app.run(port=5000, debug=True)
