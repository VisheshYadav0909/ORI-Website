from flask import Flask
app = Flask(__name__)

age = int(input("ur age: "))
def age_now(age):
    if age < 18:
        return "child"
    else:
        return "elder"

@app.route("/yoo")
def yoo():
    return age_now(age)

app.run(port=1000, debug= False)