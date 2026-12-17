<p align="center">
  <img src="https://img.shields.io/badge/MANAS-Digital%20Mental%20Health%20Platform-6366f1?style=for-the-badge&labelColor=0f172a" alt="MANAS" />
</p>

<h1 align="center">🧠 MANAS — Smart Mental Health Platform for College Students</h1>

<p align="center">
  An AI-powered, multi-role mental health support ecosystem for educational institutions.<br/>
  Built with <strong>React</strong> · <strong>Node.js</strong> · <strong>Python FastAPI</strong> · <strong>PostgreSQL</strong> · <strong>MongoDB</strong> · <strong>ChromaDB</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v18+-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-8-47A248?style=flat-square&logo=mongodb&logoColor=white" />
</p>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Setup & Installation](#-setup--installation)
  - [1. Backend (Node.js)](#1-backend-nodejs)
  - [2. Chatbot AI Service (Python)](#2-chatbot-ai-service-python)
  - [3. Frontend (React + Vite)](#3-frontend-react--vite)
- [Environment Variables](#-environment-variables)
- [Database Schema](#-database-schema)
- [API Endpoints](#-api-endpoints)
- [Role-Based Access](#-role-based-access)
- [AI Chatbot Architecture](#-ai-chatbot-architecture)
- [Screenshots](#-screenshots)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🌟 Overview

**MANAS** (Mental health Assessment, Nurturing & Assistance System) is a comprehensive digital mental health platform designed for college campuses. It connects **students**, **trained peer supporters**, **professional counsellors**, and **administrators** through a unified system that includes AI-powered chatbot conversations, PHQ-9 mental health assessments, appointment booking, crisis detection & auto-escalation, and curated resource recommendations.

The platform supports **multi-tenancy** (institution-level data isolation) and uses a **hybrid database architecture** — MongoDB for real-time chat and user profiles, PostgreSQL for structured relational data like assessments, bookings, escalations, and notifications.

---

## ✨ Key Features

### 🎓 Student Portal
- **AI Chatbot (MANAS AI)** — RAG-powered conversational AI companion with crisis detection, keyword-based intent tagging, and personalized resource recommendations inline with chat messages
- **PHQ-9 Self Assessment** — Standardized mental health screening (PHQ-9/GAD-7/GHQ-12) with automatic severity scoring and optional auto-escalation
- **Counsellor Booking** — Browse available counsellor time slots, book appointments (in-person/online/phone), and manage upcoming sessions
- **Resource Library** — Curated videos, articles, exercises & infographics filtered by PHQ severity. Like, bookmark, and search with YouTube inline playback
- **Peer & Counsellor Chat** — Real-time messaging with assigned peers and professional counsellors
- **Floating Chatbot Widget** — Persistent AI chatbot accessible from any page with session history

### 🤝 Peer Supporter Portal
- **Assigned Students** — View students under their care with severity indicators and last active timestamps
- **Peer Chat Sessions** — Manage active chat sessions with assigned students
- **Message Flagging** — Flag concerning messages for review, with escalation capability
- **Flagged Messages Review** — Dedicated view to review all flagged conversations

### 🩺 Counsellor Portal
- **Availability Slots** — Create, manage, and cancel time slots for student bookings
- **Booking Management** — View confirmed/upcoming bookings with student context and notes
- **Counsellor Chat** — Communicate with students assigned via escalation or booking
- **Student Profiles** — Deep-dive into individual student profiles with assessment history

### 🛡️ Admin Dashboard
- **Analytics & Trends** — Weekly assessment trends, severity breakdowns, and platform-wide statistics
- **Student Management** — View all students, PHQ scores, department-wise breakdown
- **Peer Management** — Promote students to peer role, search and manage peer assignments
- **Counsellor Management** — Add counsellors, manage profiles, view booking stats
- **Escalation Center** — Monitor open, in-progress, and resolved crisis escalations with full audit trail

### 🤖 AI & Crisis Detection
- **5-Layer Crisis Detection Pipeline** — Keyword scanning → pattern matching → context analysis → LLM evaluation → severity classification (1-5)
- **Auto-Escalation** — Severity ≥ 4 triggers automatic escalation with Postgres record creation and emergency contact alerting
- **RAG Knowledge Base** — ChromaDB-backed retrieval-augmented generation from ingested PDF documents (WHO guidelines, institutional policies)
- **LLM Strategy** — Gemini API with 3-key rotation + local Ollama (Llama 3.1:8b) fallback for zero-downtime
- **Intent Tag Extraction** — Keyword-based message analysis generates tags (anxiety, stress, sleep, etc.) used to dynamically query and recommend matching resources from MongoDB

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React + Vite)                   │
│         Port 5173 — Tailwind CSS, Lucide Icons, Axios           │
│   Student | Peer | Counsellor | Admin  (Role-based routing)     │
└────────────────────────────┬────────────────────────────────────┘
                             │  REST API (JWT + Cookies)
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (Node.js + Express)                   │
│                         Port 8000                                │
│  ┌──────────┐  ┌──────────┐  ┌─────────────┐  ┌─────────────┐  │
│  │   Auth   │  │ Booking  │  │  Escalation │  │  Resources  │  │
│  │ (JWT +   │  │ (Slots + │  │  (Crisis +  │  │  (CRUD +    │  │
│  │ Refresh) │  │ Calendar)│  │  Auto-esc)  │  │  Like/Save) │  │
│  └──────────┘  └──────────┘  └─────────────┘  └─────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌─────────────┐  ┌─────────────┐  │
│  │  Chat    │  │   Peer   │  │ Counsellor  │  │   Admin     │  │
│  │ (Sessions│  │ (Assign +│  │ (Slots +    │  │ (Analytics +│  │
│  │ + Msgs)  │  │  Flag)   │  │  Bookings)  │  │  Dashboard) │  │
│  └──────────┘  └──────────┘  └─────────────┘  └─────────────┘  │
│         │                                                        │
│    ┌────┴────┐                                                   │
│    ▼         ▼                                                   │
│ MongoDB   PostgreSQL                                             │
└────┬─────────────────────────────────────────────────────────────┘
     │  HTTP (internal)
     ▼
┌─────────────────────────────────────────────────────────────────┐
│               CHATBOT SERVICE (Python FastAPI)                   │
│                         Port 8001                                │
│  ┌──────────┐  ┌──────────┐  ┌─────────────┐  ┌─────────────┐  │
│  │  Crisis  │  │   RAG    │  │     LLM     │  │  Embedding  │  │
│  │ Detection│  │ Retrieval│  │  (Gemini +  │  │  (text-emb- │  │
│  │ (5-layer)│  │ (Chroma) │  │   Ollama)   │  │  eding-004) │  │
│  └──────────┘  └──────────┘  └─────────────┘  └─────────────┘  │
│  ┌──────────┐  ┌──────────────────────────────────────────────┐ │
│  │  Intent  │  │  Ingestion Pipeline (PDF → Chunk → Embed)   │ │
│  │  Tagger  │  │                                              │ │
│  └──────────┘  └──────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Lucide React, react-hot-toast, i18next |
| **Backend** | Node.js, Express 5, Mongoose 9, pg (PostgreSQL), JWT (access + refresh tokens), Helmet, Morgan, bcryptjs |
| **AI Service** | Python 3.10+, FastAPI, Pydantic, Google Generative AI (Gemini), Ollama, ChromaDB, pypdf |
| **Databases** | MongoDB (users, chat sessions, resources), PostgreSQL (assessments, bookings, escalations, notifications, slots) |
| **Vector Store** | ChromaDB (RAG knowledge base with text-embedding-004) |
| **Dev Tools** | Nodemon, ESLint, Vite HMR |

---

## 📁 Project Structure

```
smart-mental-health-platform/
│
├── backend/                        # Node.js + Express API Server
│   ├── server.js                   # Entry point — connects DBs, starts Express
│   ├── src/
│   │   ├── app.js                  # Express app setup, middleware, route mounting
│   │   ├── config/
│   │   │   ├── env.js              # Environment variable loader
│   │   │   ├── mongo.js            # MongoDB connection (Mongoose)
│   │   │   └── postgres.js         # PostgreSQL connection (pg pool) + schema init
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js   # JWT verification (access + refresh token rotation)
│   │   │   ├── role.middleware.js   # Role-based access control (RBAC)
│   │   │   └── error.middleware.js  # Global error handler
│   │   ├── models/                 # Mongoose models (MongoDB)
│   │   │   ├── Student.js          # Student profile, PHQ scores, roles
│   │   │   ├── Counsellor.js       # Counsellor profile
│   │   │   ├── Admin.js            # Admin profile
│   │   │   ├── ChatSession.js      # Chat sessions with embedded messages
│   │   │   ├── Resource.js         # Curated mental health resources
│   │   │   └── Peer.js             # Peer supporter model
│   │   ├── controllers/            # Request handlers (11 controllers)
│   │   ├── services/               # Business logic layer (9 services)
│   │   ├── routes/                 # Express route definitions (12 route files)
│   │   ├── sql/
│   │   │   └── schema.sql          # PostgreSQL schema (auto-runs on startup)
│   │   └── utils/                  # ApiResponse, ApiError, asyncHandler
│   ├── .env.example
│   └── package.json
│
├── chatbot-service/                # Python FastAPI AI Service
│   ├── main.py                     # FastAPI app entry point
│   ├── api/
│   │   ├── routes/
│   │   │   ├── chat.py             # POST /chat/message, POST /chat/analyze
│   │   │   ├── ingest.py           # POST /ingest/knowledge (PDF upload)
│   │   │   └── health.py           # GET /health
│   │   └── models/
│   │       ├── chat_request.py     # Pydantic request models
│   │       └── chat_response.py    # Pydantic response models (incl. intent_tags)
│   ├── services/
│   │   ├── chat_service.py         # Orchestrator: crisis → RAG → LLM → intent tags
│   │   ├── crisis_service.py       # 5-layer crisis detection pipeline
│   │   ├── llm_service.py          # Gemini (3-key rotation) + Ollama fallback
│   │   ├── rag_service.py          # ChromaDB retrieval + context building
│   │   └── embedding_service.py    # text-embedding-004 via Google AI
│   ├── ingestion/
│   │   ├── pdf_loader.py           # PDF text extraction
│   │   ├── chunker.py              # Text chunking (500 chars, 50 overlap)
│   │   └── ingest_pipeline.py      # Full pipeline: load → chunk → embed → store
│   ├── vectorstore/
│   │   └── chroma_client.py        # ChromaDB client setup
│   ├── core/
│   │   ├── config.py               # Environment config loader
│   │   └── prompts.py              # System prompt + RAG prompt templates
│   ├── chroma_store/               # Persisted ChromaDB data
│   ├── data/seed_docs/             # Sample PDFs for knowledge base
│   ├── .env.example
│   └── requirements.txt
│
├── frontend/                       # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx                 # Root — BrowserRouter, role-based routing
│   │   ├── main.jsx                # React DOM entry point
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # Auth state management (login, logout, token)
│   │   ├── components/
│   │   │   ├── ChatbotWidget.jsx   # Floating AI chatbot with resource cards
│   │   │   └── RouteGuards.jsx     # PrivateRoute, GuestRoute wrappers
│   │   ├── services/               # Axios API service layer (8 files)
│   │   │   ├── authService.js      # Login, register, logout, token refresh
│   │   │   ├── chatService.js      # Sessions, messages
│   │   │   ├── assessmentService.js # PHQ-9 submissions
│   │   │   ├── bookingService.js   # Slot browsing, booking
│   │   │   ├── resourceService.js  # Resources, likes, saves
│   │   │   ├── peerService.js      # Peer-specific APIs
│   │   │   ├── counsellorService.js # Counsellor-specific APIs
│   │   │   └── adminService.js     # Admin dashboard APIs
│   │   ├── pages/
│   │   │   ├── auth/               # LoginPage, RegisterPage
│   │   │   ├── student/            # StudentHome, AssessmentPage, BookingPage,
│   │   │   │                       #   StudentChatPage, ResourcesPage
│   │   │   ├── peer/               # PeerHome, PeerChatPage,
│   │   │   │                       #   AssignedStudentsPage, FlaggedMessagesPage
│   │   │   ├── counsellor/         # CounsellorHome, SlotsPage, BookingsPage,
│   │   │   │                       #   CounsellorChatPage, StudentProfilePage
│   │   │   └── admin/              # AdminHome, Analytics, Students,
│   │   │                           #   Peers, Counsellors, Escalations
│   │   ├── api/
│   │   │   └── axios.js            # Axios instance with JWT interceptor
│   │   ├── locales/                # i18n translation files
│   │   └── index.css               # Global styles
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
└── README.md
```

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

| Tool | Version | Purpose |
|---|---|---|
| **Node.js** | v18 or higher | Backend + Frontend |
| **npm** | v9+ | Package management |
| **Python** | 3.10 or higher | AI Chatbot Service |
| **PostgreSQL** | 14+ | Relational data (assessments, bookings, escalations) |
| **MongoDB** | 6+ | Document data (users, chat sessions, resources) |
| **Ollama** _(optional)_ | Latest | Local LLM fallback (Llama 3.1:8b) |

---

## 🚀 Setup & Installation

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/smart-mental-health-platform.git
cd smart-mental-health-platform
```

---

### 1. Backend (Node.js)

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
# Edit .env with your database credentials and JWT secrets (see Environment Variables section)

# Start development server
npm run dev
```

The backend will start on **http://localhost:8000**.

> **Note:** On first startup, the PostgreSQL schema (`src/sql/schema.sql`) is automatically applied via the `initPostgres()` function. Ensure your PostgreSQL database (`manas_db`) exists before starting.

#### Create the PostgreSQL database:
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE manas_db;
\q
```

---

### 2. Chatbot AI Service (Python)

```bash
# Navigate to chatbot service
cd chatbot-service

# Create virtual environment
python -m venv venv

# Activate virtual environment
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create environment file
cp .env.example .env
# Edit .env with your Gemini API keys and Ollama config

# Start the service
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

The AI service will start on **http://localhost:8001**.

#### Ingest Knowledge Base (Optional but Recommended):

Upload a PDF to populate the RAG knowledge base:

```bash
curl -X POST http://localhost:8001/ingest/knowledge \
  -F "file=@/path/to/mental-health-guide.pdf" \
  -F "source=WHO Guidelines"
```

#### Setup Ollama (Optional — Local LLM Fallback):

```bash
# Install Ollama from https://ollama.com
# Pull the model
ollama pull llama3.1:8b

# Ollama runs automatically on http://localhost:11434
```

---

### 3. Frontend (React + Vite)

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

The frontend will start on **http://localhost:5173**.

---

### 🟢 All Services Running

| Service | URL | Command |
|---|---|---|
| **Frontend** | http://localhost:5173 | `cd frontend && npm run dev` |
| **Backend** | http://localhost:8000 | `cd backend && npm run dev` |
| **AI Service** | http://localhost:8001 | `cd chatbot-service && uvicorn main:app --host 0.0.0.0 --port 8001 --reload` |
| **Health Check** | http://localhost:8000/health | Auto |
| **AI Health** | http://localhost:8001/health | Auto |

---

## 🔐 Environment Variables

### Backend (`backend/.env`)

```env
# Server
PORT=8000
NODE_ENV=development

# PostgreSQL
PG_HOST=localhost
PG_PORT=5432
PG_USER=postgres
PG_PASSWORD=your_password
PG_DATABASE=manas_db

# MongoDB
MONGO_URI=mongodb://localhost:27017/manas_db

# JWT (generate with: node -e "console.log(require('crypto').randomBytes(64).toString('hex'))")
ACCESS_TOKEN_SECRET=your_64_byte_hex_secret
REFRESH_TOKEN_SECRET=your_64_byte_hex_secret
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# Cookie
COOKIE_SECRET=your_cookie_secret

# AI Service
AI_SERVICE_URL=http://localhost:8001

# Twilio SMS (optional — Phase 3)
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
# TWILIO_PHONE_NUMBER=
```

### Chatbot Service (`chatbot-service/.env`)

```env
# Gemini API Keys (3 accounts for rotation)
GEMINI_KEY_1=your_gemini_api_key_1
GEMINI_KEY_2=your_gemini_api_key_2
GEMINI_KEY_3=your_gemini_api_key_3
GEMINI_MODEL=gemini-1.0-pro
EMBEDDING_MODEL=models/text-embedding-004

# Ollama (local fallback)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1:8b

# ChromaDB
CHROMA_PERSIST_PATH=./chroma_store

# Service
PORT=8001
NODE_BACKEND_URL=http://localhost:8000
```

---

## 🗄️ Database Schema

### MongoDB Collections

| Collection | Description |
|---|---|
| `students` | Student profiles — name, email, roles, PHQ scores, department, emergency contacts |
| `counsellors` | Counsellor profiles — specializations, qualifications |
| `admins` | Admin accounts |
| `chatsessions` | Chat sessions with embedded message arrays, escalation refs, resources |
| `resources` | Mental health resources (videos, articles, exercises) with tags, PHQ ranges, engagement |

### PostgreSQL Tables

| Table | Description |
|---|---|
| `counsellor_slots` | Counsellor availability time slots |
| `slot_bookings` | Student booking records |
| `phq_assessments` | PHQ-9/GAD-7/GHQ-12 assessment results with raw responses |
| `escalations` | Crisis escalation records with severity, trigger source, resolution status |
| `notifications` | In-app/SMS/email notification records |
| `admin_weekly_summary` | Materialized view for analytics dashboard |

---

## 🔌 API Endpoints

### Authentication
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register student account |
| POST | `/api/auth/login/:role` | Public | Login by role (student/peer/counsellor/admin) |
| POST | `/api/auth/refresh-token` | Any | Refresh JWT access token |
| POST | `/api/auth/logout` | Any | Logout + clear cookies |

### Student
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/students/me` | Student | Get own profile |
| GET | `/api/students/phq-history` | Student | PHQ assessment history |
| PUT | `/api/students/me` | Student | Update profile |

### Chat
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/chat/sessions` | Student | Create chat session |
| GET | `/api/chat/sessions` | Student | List my sessions |
| GET | `/api/chat/sessions/:id` | Any participant | Get session with messages |
| POST | `/api/chat/sessions/:id/messages` | Any participant | Send message (auto-routes to AI for chatbot sessions) |
| PATCH | `/api/chat/sessions/:id/close` | Any participant | Close session |
| PATCH | `/api/chat/sessions/:id/escalate` | Student/Peer | Escalate session |

### Assessments
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/assessments/submit` | Student | Submit PHQ-9 assessment |
| GET | `/api/assessments/history` | Student | Get assessment history |

### Bookings
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/bookings/available-slots` | Student | Browse available counsellor slots |
| POST | `/api/bookings/book` | Student | Book an appointment |
| GET | `/api/bookings/my-bookings` | Student | View my bookings |
| PATCH | `/api/bookings/:id/cancel` | Student | Cancel booking |

### Resources
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/resources` | Student | List all resources (search, filter, sort) |
| GET | `/api/resources/recommended` | Student | Get PHQ-based recommendations |
| GET | `/api/resources/saved` | Student | Get saved/bookmarked resources |
| POST | `/api/resources/:id/like` | Student | Toggle like |
| POST | `/api/resources/:id/save` | Student | Toggle bookmark |

### Peer
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/peers/profile` | Peer | Get peer profile |
| PUT | `/api/peers/profile` | Peer | Update availability/languages |
| GET | `/api/peers/assigned-students` | Peer | View assigned students |
| GET | `/api/peers/sessions` | Peer | View peer sessions |
| PATCH | `/api/peers/sessions/:sid/messages/:mid/flag` | Peer | Flag a message |

### Counsellor
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/counsellors/profile` | Counsellor | Get profile |
| POST | `/api/counsellors/slots` | Counsellor | Create availability slot |
| GET | `/api/counsellors/slots` | Counsellor | View my slots |
| GET | `/api/counsellors/bookings` | Counsellor | View my bookings |

### Escalations
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/escalations` | Any auth role | Create escalation |
| GET | `/api/escalations` | Admin/Counsellor | List escalations |
| PATCH | `/api/escalations/:id/status` | Admin/Counsellor | Update status |
| PATCH | `/api/escalations/:id/resolve` | Admin/Counsellor | Resolve escalation |

### Admin
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/admin/dashboard` | Admin | Dashboard stats |
| GET | `/api/admin/analytics/trends` | Admin | Assessment trends over time |
| GET | `/api/admin/analytics/weekly` | Admin | Weekly assessment summaries |
| GET | `/api/admin/students` | Admin | List all students |
| POST | `/api/admin/peers` | Admin | Promote student to peer |
| POST | `/api/admin/counsellors` | Admin | Add new counsellor |
| GET | `/api/admin/escalations` | Admin | View all escalations |

### AI Chatbot Service
| Method | Route | Port | Description |
|---|---|---|---|
| GET | `/health` | 8001 | Service health + ChromaDB status |
| POST | `/chat/message` | 8001 | Process message → crisis detect → RAG → LLM → intent tags |
| POST | `/chat/analyze` | 8001 | Lightweight peer message analysis (keyword scan only) |
| POST | `/ingest/knowledge` | 8001 | Upload PDF to RAG knowledge base |

---

## 👥 Role-Based Access

| Role | Home Route | Capabilities |
|---|---|---|
| **Student** | `/student` | Chat (AI + peer + counsellor), Assessments, Bookings, Resources |
| **Peer** | `/peer` | All student features + Assigned Students, Chat sessions, Flag messages |
| **Counsellor** | `/counsellor` | Manage slots, View bookings, Chat with students, Student profiles |
| **Admin** | `/admin` | Analytics, Manage students/peers/counsellors, Escalation center |

> **Note:** A peer is a student with the additional `peer` role. They retain access to all student features.

---

## 🤖 AI Chatbot Architecture

```
Student Message
      │
      ▼
┌─────────────────┐
│ Crisis Detection │ ← 5-layer pipeline (keywords, patterns, context, LLM, severity)
│  Severity: 1-5   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Intent Tagging   │ ← Keyword extraction → tags: [anxiety, breathing, stress...]
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ RAG Retrieval    │ ← ChromaDB similarity search → top-K relevant chunks
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ LLM Generation   │ ← System prompt + RAG context + chat history + student context
│ Gemini → Ollama  │    (Gemini with 3-key rotation, Ollama fallback)
└────────┬────────┘
         │
         ▼
┌─────────────────┐        ┌─────────────────┐
│ Python Response  │───────▶│ Node.js Backend  │
│ reply + crisis   │        │ Query Resources  │ ← intent_tags → MongoDB Resource find
│ + intent_tags    │        │ Save to session  │
└─────────────────┘        │ Auto-escalate    │ ← severity ≥ 4 → Postgres escalation
                           │ Return to client │
                           └─────────────────┘
```

### Resource Recommendation Flow
1. Python extracts `intent_tags` from the student's message (e.g., `["anxiety", "breathing", "coping"]`)
2. Node.js receives tags and queries MongoDB `Resource` collection matching tags + student's PHQ score range
3. Top 3 resources (sorted by engagement) are embedded into the bot message and stored in MongoDB
4. Frontend renders clickable resource cards below the AI response — YouTube videos play inline, articles open in new tab

---

## 🖼️ Screenshots

> _Add screenshots of the platform here_

| Feature | Screenshot |
|---|---|
| Student Home | _Coming soon_ |
| AI Chatbot with Resource Cards | _Coming soon_ |
| PHQ-9 Assessment | _Coming soon_ |
| Booking Page | _Coming soon_ |
| Admin Dashboard | _Coming soon_ |
| Counsellor Slots | _Coming soon_ |

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the ISC License.

---

<p align="center">
  Built with ❤️ for student mental health
</p>
