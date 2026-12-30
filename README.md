# 🎈 Pennywise

### Know where every penny goes.

Pennywise is a full-stack personal finance tracking application built using the MERN stack. It provides a web-based platform for users to manage their expenses, maintain financial records, and keep track of their spending.

The application follows a client-server architecture, combining a React frontend with a Node.js and Express backend, while MongoDB handles data persistence.

## ✨ Features

- **User Authentication:** Secure user registration and login using JWT-based authentication.
- **Protected Routes:** Restricts access to authenticated users through route protection.
- **Authentication State Management:** Centralized authentication state using React Context API.
- **API Integration:** Frontend and backend communication using Axios.
- **Expense Management:** Manage personal expense records.
- **Database Integration:** Persistent data storage using MongoDB.
- **RESTful API:** Backend functionality exposed through structured API endpoints.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend development |
| JavaScript | Application logic |
| Node.js | Backend runtime |
| Express.js | REST API development |
| MongoDB | Database |
| JWT | Authentication |
| Axios | HTTP requests |
| CSS | Styling |
| Git & GitHub | Version control |

## 🏗️ Architecture

Pennywise uses a client-server architecture.

```text
             CLIENT
               |
        React Application
               |
          Axios Requests
               |
               v
             SERVER
               |
        Node.js + Express
               |
       Authentication Layer
               |
        API Routes / Logic
               |
               v
            DATABASE
               |
             MongoDB
```

## 🔐 Authentication Flow

The authentication system uses JSON Web Tokens (JWT).

1. Users submit their login credentials through the React frontend.
2. The backend validates the submitted credentials.
3. Following successful authentication, the backend issues a JWT.
4. The frontend stores the token in localStorage.
5. React Context API maintains the authentication state.
6. PrivateRoute protects pages that require authentication.
7. The `/auth/profile` endpoint retrieves the authenticated user's profile.

## 📂 Project Structure

```text
Pennywise/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── ...
│   ├── public/
│   └── package.json
│
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   └── package.json
│
├── .gitignore
└── README.md
```

*The structure above is illustrative. Adjust it to match the actual repository.*

## 🚀 Getting Started

### Prerequisites

- Node.js and npm
- MongoDB or a MongoDB Atlas account
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/pennywise.git
cd pennywise
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file in the backend directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Start the backend:

```bash
npm run dev
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the local URL provided by Vite in your browser.

*Note: Adjust directory names, environment variable names and startup commands according to the actual project configuration.*

## 🔗 API Integration

The frontend communicates with the Express backend through HTTP requests using Axios.

The authentication functionality includes:

- User registration and login.
- JWT-based authentication.
- Protected profile retrieval.
- Authentication state management.

## 🔮 Future Improvements

- Expense categorization and filtering.
- Monthly and yearly spending summaries.
- Interactive financial dashboards.
- Expense analytics and visualizations.
- Budget tracking and management.
- Exportable financial reports.
- Automated backend and frontend testing.

## 📚 Learning Outcomes

Building Pennywise provided practical experience with:

- Developing a full-stack MERN application.
- Designing and integrating REST APIs.
- Implementing JWT-based authentication.
- Managing global state using React Context API.
- Connecting frontend applications with backend services.
- Working with MongoDB for persistent data storage.
- Structuring a client-server application.

## 📄 License

This project is licensed under the MIT License. See the `LICENSE` file for details.

---

**Pennywise** 🎈

*Take control of your spending, one penny at a time.*
