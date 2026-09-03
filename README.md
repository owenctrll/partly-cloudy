# partly-cloudy


## environment set up

before running the project, install: 

-git

-JDK 21

-Node.js

-an IDE of your choice

Verify you have them by checking the version no.

Maven does not need to be installed seperately because its contained in the project 

## clone the repository:
git clone https://github.com/owenctrll/partly-cloudy.git

cd partly-cloudy

code .

## running the back end
open a terminal in the project directory and run:

cd backend

.\mvnw.cmd spring-boot:run


the back end is running at http://localhost:8080

the test endpoint is http://localhost:8080/api/test

## running the front end
open a second terminal and run:

cd frontend

npm installl

npm run dev


the front end is running at http://localhost:5173

note: npm install only needs to happen 

1.right after the initial cloning of the project

2.when dependencies change

## Development
both the frontend and backend need to be running (occupying seperate terminals)

frontend: http://localhost:5173

backend: http://localhost:8080
