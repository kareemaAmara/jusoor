import requests
import getpass

url = "http://127.0.0.1:8000/api/users/login/"

email = input("Email: ")
password = getpass.getpass("Password: ")

data = {
    "email": email,
    "password": password
}

response = requests.post(url, json=data)

print("Status Code:", response.status_code)
print("Response:", response.text)
