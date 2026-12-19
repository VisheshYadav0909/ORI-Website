from flask import Flask 

app = Flask (__name__)

@app.route("/greet")
def greet():
    return "hiiii"

app.run(port=1000, debug = True)
