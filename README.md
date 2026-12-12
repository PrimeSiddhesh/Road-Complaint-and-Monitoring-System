# 🛣️ Road Complaint & Monitoring System

**Live Demo:** [https://road-complaint-and-monitoring-syste.vercel.app/](https://road-complaint-and-monitoring-syste.vercel.app/)

A comprehensive full-stack solution designed to bridge the gap between citizens and local government authorities for road infrastructure maintenance. This platform allows citizens to report road issues with photographic evidence and precise geolocation, while providing a structured administrative workflow for verification and resolution.

---

## 🌟 Motivation & Problem Statement

### The "Why" Behind This Project
In many developing regions, especially in India, the process of reporting a broken road or a hazardous pothole is often opaque and frustrating. Citizens usually don't know which department to contact, and even when they do, there is no way to track if their complaint is being processed. 

**I built this project to solve three core problems:**
1.  **Lack of Transparency**: Citizens often feel their voices aren't heard. This system provides a public map and a personal dashboard to show that "Action is being taken."
2.  **Geographic Mismanagement**: Authorities often get vague descriptions like "road near the temple." By integrating **Leaflet Maps**, we provide exact GPS coordinates, ensuring the repair crew knows exactly where to go.
3.  **Administrative Bottlenecks**: By implementing a **2-Tier Admin System**, we ensure that local (Taluka) issues are handled by local officials, while the Super Admin can monitor efficiency across the entire state.

### Real-World Impact
This project transforms a passive citizen into an active participant in governance. It promotes accountability and ensures that infrastructure budget is spent on the most critical, highly-reported issues first.

---

## 🛠️ Tech Stack & Rationale

| Technology | Purpose | Why We Used It |
| :--- | :--- | :--- |
| **React.js** | Frontend | Enables a dynamic, responsive, and fast user interface with a smooth Single Page Application (SPA) experience. |
| **Node.js & Express** | Backend | Provides a scalable and efficient environment for handling API requests and managing business logic. |
| **MongoDB Atlas** | Database | A flexible NoSQL database that easily handles complex complaint data and geographic coordinates. |
| **Google Gemini 2.5 Flash** | AI Vision & Chat | Powers the smart chatbot and the **Auto-Tagging Vision System** which automatically analyzes complaint photos to generate descriptions and assign severity levels. |
| **Leaflet & OSRM** | Maps & Routing | Used for precise location picking and visualizing complaint density across regions. |
| **Cloudinary** | Media Storage | Stores citizen complaint photos, Taluka Admin Government ID photos, and resolved road proof images (with local disk fallback). |
| **Brevo HTTP API** | Email Service | Replaces traditional SMTP to guarantee secure, unblocked OTP delivery for citizen & admin registration, approval alerts, and resolution notifications using HTTPS (Port 443). |
| **JWT** | Authentication | Ensures secure, token-based role-scoped access control for citizens, Taluka Admins, and the Super Admin. |

---

## 🚀 Key Features & Working Flow

1.  **Citizen Reporting & Fraud Flags**: Users register and verify their accounts via Email OTP. They submit complaints by uploading a photo, selecting their location (State → District → Taluka), and drawing the affected road segment on an interactive Leaflet + OSRM map. The backend automatically flags potential duplicate reports (within 100m via Haversine distance) or high-frequency submissions.
2.  **✨ AI Vision Auto-Tagging**: Upon uploading an image of a road issue, **Gemini 2.5 Flash Vision** analyzes the photo to automatically generate a description and severity level (`Low` to `Critical`).
3.  **Separated 2-Tier Admin Portals**:
    *   **Super Admin Portal (`/superadmin/login`)**: Dedicated login for the single pre-configured Super Admin (no self-registration) with backend role enforcement.
    *   **Taluka Admin Portal (`/taluka-admin/login` & `/taluka-admin/register`)**: Dedicated login and onboarding portal for local Taluka officials with backend role enforcement.
4.  **Verified Taluka Admin Onboarding**:
    *   Applicants submit their **First Name, Surname, 10-digit Mobile Number, State → District → Taluka jurisdiction, Username, Email, Password, and Government ID Photo**.
    *   Applicants must verify their email via a **6-digit OTP** before submitting their application.
    *   The **Super Admin** reviews full applicant details, OTP status, and the **Government ID Photo** in the **Inspect ID** modal before approving or declining (sending an automated status email via Brevo).
    *   Approved Taluka Admins can view all their personal details, jurisdiction, verification status, and submitted Government ID on their **Admin Profile (`/admin/profile`)**.
5.  **Resolution Proof & Citizen Email Notification**:
    *   When resolving a complaint, Taluka Admins can upload a **Resolved Road Proof Photo** and confirm resolution.
    *   The citizen automatically receives an **email notification** via Brevo containing the resolution date/time, full complaint details, and the proof photo—and can also view the proof photo and resolution timestamp on their **Complaint Detail** page.
6.  **AI Chatbot Assistance & Analytics**: A Gemini-powered smart assistant guides users 24/7, while interactive Leaflet maps, Chart.js statistics, and CSV exports provide full visibility across regions.

---

## 🔐 Test Credentials
> [!NOTE]
> If the password **123** does not work for any account, please try **123456**.

### 👤 User Accounts
*   **Pune City User**: `dabangraja178@gmail.com` | Pass: `123`
*   **Satara City User**: `siddheshpawar129@gmail.com` | Pass: `123`
*   **User**: `heysid560@gmail.com` | Pass: `123`

### 👮 Admin Accounts
*   **Super Admin (Main)**: `siddhesh.s.contact@gmail.com` | Pass: `123`
*   **Pune Taluka Admin**: `heysid560@gmail.com` | Pass: `123`
*   **Satara Taluka Admin**: `siddheshpawar785@gmail.com` | Pass: `123`
*   **Sangli Urban Taluka Admin**: `siddheshcodes9@gmail.com` | Pass: `123`
*   **Andheri (Mumbai City) Taluka Admin**: `swapnildadagemini@gmail.com` (Username: `Mumbai_Andheri_Admin`) | Pass: `123` | Sarvesh Pawar | Mobile: `1111111111` (Maharashtra → Mumbai City → Andheri)

---

## ⚙️ Maintenance & Configuration (Personal Reference)
*   **Google Gemini API Key**: Managed via `dabangraja178@gmail.com`
*   **MongoDB Atlas**: Hosted on `siddhesh.s.contact@gmail.com`
*   **Cloudinary Storage**: Hosted on `siddhesh.s.contact@gmail.com`
*   **Brevo HTTP API**: Configured using `siddheshpawar1196@gmail.com`

---

## 🏗️ Project Structure

```text
├── backend/               # Standalone API Server (Render)
│   ├── config/            # DB, Cloudinary & Brevo Email configurations
│   ├── middleware/        # JWT auth middleware
│   ├── models/            # Mongoose schemas (User, Admin, Complaint, EmailVerification, AuditLog, ResetToken)
│   ├── routes/            # API endpoints (Auth, Admin, Chat, Complaints)
│   ├── utils/             # Shared OTP generation, hashing & rate-limiting helpers
│   └── server.js          # Entry point & Super Admin bootstrap
├── frontend/              # Standalone React App (Vercel)
│   ├── public/            # Custom SVG favicon & SPA redirects
│   ├── src/components/    # Reusable UI (Navbar, ChatWidget, LocationPicker, ComplaintLocationMap)
│   ├── src/context/       # AuthContext session management
│   ├── src/pages/         # Citizen, Taluka Admin & Super Admin views
│   ├── src/services/      # API communication layer
│   └── vercel.json        # SPA routing config
└── README.md
```

**Developed by Siddhesh Pawar** 🚀
