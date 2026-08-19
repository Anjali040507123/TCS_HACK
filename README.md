# BranchFlow AI 🚀

BranchFlow AI is an AI-powered smart queue management and resource optimization platform designed for physical service branches (such as bank branches, retail stores, or government service offices). It helps streamline customer flow, minimize wait times, predict bottlenecks, and optimize staff allocation using real-time tracking, simulation models, and intelligent recommendations.

---

## 🌟 Key Features

### 👤 Customer Experience
* **Branch Locator & Finder**: View physical branches, address, and live operational stats.
* **Appointment Booking**: Pre-book time slots for specific branch services.
* **Digital Token Generation**: Generate walk-in tokens digitally.
* **Live Queue Tracking**: Track active queue queue positions and estimated wait times in real time.
* **Feedback System**: Rate the service quality after a visit.

### 💼 Employee Dashboard
* **Service Queue Management**: Call the next customer, mark service completed, or transfer customers.
* **Skills Configuration**: Assign and manage service skills for agents.
* **Real-time Status Updates**: Dynamic status changes synced using WebSockets.

### 📊 Manager & Admin Portal
* **Network & Branch Overview**: Comprehensive dashboard to monitor active branches, queues, and employee status.
* **Service Desk Simulations**: Run simulations to analyze impact under different customer load conditions.
* **Bottleneck Analysis**: Predictive model reports warning of potential delay zones or understaffed services.
* **Analytical Insights**: Recharts-based visualization of peak hours, service feedback ratings, and historical performance.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS, Recharts, Lucide Icons, Socket.io-client, React Hook Form, React Router DOM |
| **Backend** | Node.js, Express.js, TypeScript, PostgreSQL (`pg`), MongoDB (`mongoose`), Socket.io, JSON Web Token (JWT), BcryptJS |
| **Development** | Tsx, Oxlint, PostCSS, Autoprefixer |

---

## 📁 Repository Structure

```text
TCS_HACK/
├── backend/                  # Node.js + Express + TypeScript Backend
│   ├── src/
│   │   ├── config/           # Database connections (Mongoose, pg)
│   │   ├── db/               # SQL schema definitions and database seeding
│   │   ├── middleware/       # Auth validation, Error handlers
│   │   ├── routes/           # API Endpoints (Auth, Branches, Queues, etc.)
│   │   └── services/         # Core business logic (Simulations, Analytics, Predictions)
│   ├── package.json
│   └── tsconfig.json
├── frontend/                 # React + Vite + TailwindCSS Frontend
│   ├── src/
│   │   ├── assets/           # Visual resources
│   │   ├── components/       # Reusable layout and structure parts
│   │   ├── context/          # Global Auth and Socket state providers
│   │   ├── pages/            # Application views (Customer, Employee, Admin, Manager)
│   │   └── types/            # TypeScript interfaces and types
│   ├── index.html
│   ├── tailwind.config.js
│   └── package.json
└── .gitignore                # Root gitignore excluding dependencies and configs
```

---

## ⚙️ Getting Started

### 📋 Prerequisites
Ensure you have the following installed on your machine:
* [Node.js](https://nodejs.org/) (v18+)
* [PostgreSQL](https://www.postgresql.org/)
* [MongoDB](https://www.mongodb.com/)

---

### 💻 Backend Setup

1. **Navigate to the backend folder**:
   ```bash
   cd backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the `backend/` directory (already configured with local defaults in `.env`):
   ```env
   PORT=5001
   NODE_ENV=development
   PGUSER=postgres
   PGPASSWORD=your_postgres_password
   PGHOST=localhost
   PGDATABASE=branchflow_db
   PGPORT=5432
   MONGO_URI=mongodb://localhost:27017/TCS
   JWT_SECRET=supersecretbranchflowkey
   ```

4. **Initialize and Seed the Databases**:
   Ensure PostgreSQL and MongoDB are running locally, then execute:
   ```bash
   # Create PostgreSQL tables
   npm run db:init
   
   # Populate PostgreSQL and MongoDB with initial seed data
   npm run db:seed
   ```

5. **Start the backend development server**:
   ```bash
   npm run dev
   ```
   The backend API will run on `http://localhost:5001`.

---

### 💻 Frontend Setup

1. **Navigate to the frontend folder**:
   ```bash
   cd ../frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the frontend development server**:
   ```bash
   npm run dev
   ```
   The frontend application will be hosted on `http://localhost:5173`.

---

## 📝 Scripts Reference

### Backend Scripts
* `npm run dev`: Starts the TypeScript file watch compiler and dev server via `tsx`.
* `npm run build`: Compiles TypeScript files into the `dist/` directory.
* `npm run start`: Runs the compiled backend build.
* `npm run db:init`: Runs database schema definition setup for PostgreSQL.
* `npm run db:seed`: Seeds database with initial system users, roles, and branch data.

### Frontend Scripts
* `npm run dev`: Launches the Vite development server with Hot Module Replacement (HMR).
* `npm run build`: Bundles the React application for production.
* `npm run lint`: Fast code quality and style check using Oxlint.
