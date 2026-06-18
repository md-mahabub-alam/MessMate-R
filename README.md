# Messmate

Messmate is a mess management web application for managing shared meals, members, expenses, notices, payments, reports, and daily mess operations. It includes a Node.js/Express backend with MongoDB and a static HTML, CSS, and JavaScript frontend.

## Features

- User signup, login, logout, JWT authentication, and profile management
- Password reset flow
- Create and join messes
- Manager and member dashboards
- Member management with roles, balances, notes, and transaction history
- Daily meal entry and meal list management
- Expense and daily expense tracking
- Payment and due tracking
- Manager reports and member-submitted reports
- Mess notices with read status
- Join request handling
- Real-time socket support for join request updates
- Shared frontend shell, route guard, and unified UI styles

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express.js
- Database: MongoDB with Mongoose
- Authentication: JWT
- Realtime: Socket.IO

## Project Structure

```text
Messmate/
+-- Backend/
|   +-- config/
|   +-- controllers/
|   +-- models/
|   +-- routes/
|   +-- sockets/
|   +-- package.json
|   +-- server.js
+-- Frontend/
|   +-- css/
|   +-- js/
|   +-- pages/
|   +-- home.html
+-- images/
+-- package.json
+-- README.md
```

## Getting Started

### Prerequisites

- Node.js installed
- MongoDB database connection string
- A browser for the frontend

### Backend Setup

1. Go to the backend folder:

```bash
cd Backend
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file inside the `Backend` folder:

```env
PORT=5001
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
```

4. Start the backend server:

```bash
npm start
```

For development with nodemon:

```bash
npm run dev
```

The backend will run on the port defined in `.env`, for example:

```text
http://localhost:5001
```

### Frontend Setup

Open the frontend pages directly in a browser, starting with:

```text
Frontend/home.html
```

If your browser blocks local requests, serve the frontend with a simple local server from the project root:

```bash
npx serve Frontend
```

Then open the URL shown in the terminal.

## API Routes

### User Routes

Base path:

```text
/api/user
```

Available routes:

- `POST /signup`
- `POST /login`
- `POST /forgot-password`
- `POST /reset-password`
- `GET /me`
- `PATCH /me`
- `GET /me/submitted-reports`
- `POST /logout`

### Mess Routes

Base path:

```text
/api/mess
```

Available routes:

- `POST /create`
- `POST /join`
- `GET /:messId`
- `GET /:messId/members`
- `PATCH /:messId/name`
- `PATCH /:messId/monthly-totals`
- `DELETE /:messId`
- `POST /:messId/meal-entries`
- `GET /:messId/meal-entries/day`
- `PATCH /:messId/members/:memberId/role`
- `PATCH /:messId/members/:memberId/balance-note`
- `POST /:messId/members/:memberId/transactions`
- `GET /:messId/members/:memberId/transactions`
- `DELETE /:messId/members/:memberId`
- `POST /:messId/reports`
- `GET /:messId/reports`
- `PATCH /:messId/reports/:reportId/read`

### Join Request Routes

Base path:

```text
/api/joinRequest
```

Available routes:

- `POST /create`
- `POST /authenticate`
- `GET /`
- `GET /:requestId`
- `PUT /update`

### Notice Routes

Base path:

```text
/api/notice
```

Available routes:

- `POST /mess/:messId`
- `GET /mess/:messId`
- `PATCH /:noticeId/read`

## Environment Variables

The backend requires these variables:

```env
PORT=5001
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
```

Keep `.env` private and do not commit it to GitHub.

## Notes

- Backend source code is inside `Backend/`.
- Frontend source code is inside `Frontend/`.
- The frontend uses browser JavaScript and communicates with the backend API.
- Protected routes require a JWT token in the `Authorization` header:

```text
Authorization: Bearer your_token_here
```

## Author

Developed by Alimuzzaman Adil.
