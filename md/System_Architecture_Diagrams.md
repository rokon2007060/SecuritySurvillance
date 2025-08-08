# Security Surveillance System - Architecture Diagrams

## 1. System Overview Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    SECURITY SURVEILLANCE SYSTEM                           │
│                           System Architecture                              │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   ML Service    │
│  (React.js)     │◄──►│  (Node.js)      │◄──►│  (Python)       │
│                 │    │                 │    │                 │
│ • Dashboard     │    │ • REST API      │    │ • MoViNet A2    │
│ • Analytics     │    │ • WebSocket     │    │ • Detection     │
│ • Camera Mgmt   │    │ • Auth          │    │ • Processing    │
│ • User Mgmt     │    │ • Database      │    │ • Alerts        │
│ • Real-time UI  │    │ • File Storage  │    │ • Multi-thread  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   WebSocket     │    │   MongoDB       │    │   External      │
│   Connection    │    │   Database      │    │   Services      │
│                 │    │                 │    │                 │
│ • Real-time     │    │ • Users         │    │ • Email (SMTP)  │
│ • Live Video    │    │ • Cameras       │    │ • SMS (Twilio)  │
│ • Alerts        │    │ • Anomalies     │    │ • Push Notif    │
│ • Chat          │    │ • Logs          │    │ • Storage       │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 2. Data Flow Architecture

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Camera    │───►│   Frame     │───►│   ML        │───►│  Detection  │
│   Stream    │    │  Buffer     │    │  Service    │    │  Results    │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Temporal   │    │  Model      │    │  Alert      │
                    │  Smoothing  │    │  Inference  │    │  Generation │
                    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Confidence │    │  Violence   │    │  Backend    │
                    │  Threshold  │    │  Detection  │    │  Database   │
                    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Frontend   │◄───│  Real-time  │◄───│  WebSocket  │
                    │  Dashboard  │    │  Updates    │    │  Broadcast  │
                    └─────────────┘    └─────────────┘    └─────────────┘
```

## 3. User Authentication Flow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   User      │───►│   Frontend  │───►│   Backend   │───►│  Database   │
│   Login     │    │  Form       │    │  Auth API   │    │  Validation │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  JWT Token  │    │  Role       │    │  Permission │
                    │  Generation │    │  Validation │    │  Check      │
                    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Dashboard  │    │  Camera     │    │  Feature    │
                    │  Redirect   │    │  Assignment │    │  Access     │
                    └─────────────┘    └─────────────┘    └─────────────┘
```

## 4. ML Service Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    ML SERVICE ARCHITECTURE                     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Camera    │───►│   Frame     │───►│  Preprocess │
│   Input     │    │  Buffer     │    │  Pipeline   │
└─────────────┘    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Multi-     │    │  MoViNet    │
                    │  Threaded   │───►│  A2 Model   │
                    │  Processor  │    │  Inference  │
                    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Temporal   │    │  Violence   │
                    │  Smoothing  │───►│  Detection  │
                    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Alert      │───►│  Backend    │
                    │  Queue      │    │  Database   │
                    └─────────────┘    └─────────────┘
```

## 5. Role-based Access Control

```
┌─────────────────────────────────────────────────────────────────┐
│                    ROLE-BASED ACCESS CONTROL                   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│    Admin    │    │  Security   │    │ Gatekeeper  │    │  Operator   │
│             │    │   Officer   │    │             │    │             │
│ • Full      │    │ • Assigned  │    │ • Gate      │    │ • Limited   │
│   Access    │    │   Cameras   │    │   Cameras   │    │   Access    │
│ • User Mgmt │    │ • Analytics │    │ • Quick     │    │ • Alerts    │
│ • System    │    │ • Alerts    │    │   Actions   │    │ • Reports   │
│   Settings  │    │ • Reports   │    │ • Access    │    │ • Basic     │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
         │                   │                   │                   │
         ▼                   ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Complete   │    │  Area-      │    │  Gate-      │    │  Limited    │
│  Dashboard  │    │  Specific   │    │  Focused    │    │  Dashboard  │
│  Access     │    │  Dashboard  │    │  Dashboard  │    │  Access     │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

## 6. Alert Notification Flow

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   ML        │───►│   Backend   │───►│  Alert      │───►│  User       │
│  Detection  │    │  Server     │    │  Service    │    │  Notification│
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Database   │    │  Multi-     │    │  Real-time  │
                    │  Storage    │    │  Channel    │    │  Dashboard  │
                    └─────────────┘    └─────────────┘    └─────────────┘
                           │                   │                   │
                           ▼                   ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
                    │  Email      │    │  SMS        │    │  Push       │
                    │  Service    │    │  Service    │    │  Notification│
                    └─────────────┘    └─────────────┘    └─────────────┘
```

## 7. Database Schema

```
┌─────────────────────────────────────────────────────────────────┐
│                        DATABASE SCHEMA                         │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│    Users    │    │   Cameras   │    │  Anomalies  │
│             │    │             │    │             │
│ • _id       │    │ • _id       │    │ • _id       │
│ • username  │    │ • name      │    │ • cameraId  │
│ • email     │    │ • location  │    │ • timestamp │
│ • password  │    │ • status    │    │ • type      │
│ • role      │    │ • url       │    │ • severity  │
│ • firstName │    │ • ptz       │    │ • status    │
│ • lastName  │    │ • assigned  │    │ • confidence│
│ • status    │    │ • zones     │    │ • metadata  │
└─────────────┘    └─────────────┘    └─────────────┘
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  User       │    │  Camera     │    │  Anomaly    │
│  Relations  │    │  Relations  │    │  Relations  │
│             │    │             │    │             │
│ • camera    │    │ • users     │    │ • camera    │
│   assignments│    │ • anomalies │    │ • users     │
│ • anomalies │    │ • zones     │    │ • logs      │
│ • logs      │    │ • recordings│    │ • notifications│
└─────────────┘    └─────────────┘    └─────────────┘
```

## 8. Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    DEPLOYMENT ARCHITECTURE                     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Docker    │    │   Docker    │    │   Docker    │
│  Frontend   │    │  Backend    │    │  ML Service │
│  Container  │    │  Container  │    │  Container  │
│             │    │             │    │             │
│ • React.js  │    │ • Node.js   │    │ • Python    │
│ • Nginx     │    │ • Express   │    │ • Flask     │
│ • Static    │    │ • MongoDB   │    │ • TensorFlow│
│   Files     │    │ • WebSocket │    │ • OpenCV    │
└─────────────┘    └─────────────┘    └─────────────┘
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Docker    │    │   Docker    │    │   Docker    │
│   Network   │    │   Volumes   │    │   External  │
│             │    │             │    │   Services  │
│ • Internal  │    │ • Data      │    │ • Email     │
│   Comm      │    │   Storage   │    │ • SMS       │
│ • Load      │    │ • Logs      │    │ • Storage   │
│   Balance   │    │ • Models    │    │ • Monitoring│
└─────────────┘    └─────────────┘    └─────────────┘
```

## 9. Component Interaction Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    COMPONENT INTERACTION                       │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Frontend  │◄───│   Backend   │◄───│   ML        │
│  (React)    │    │  (Node.js)  │    │  Service    │
│             │    │             │    │  (Python)   │
│ • Dashboard │    │ • API       │    │ • Detection │
│ • Camera    │    │ • Auth      │    │ • Processing│
│ • Users     │    │ • Database  │    │ • Alerts    │
│ • Analytics │    │ • WebSocket │    │ • Models    │
└─────────────┘    └─────────────┘    └─────────────┘
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   WebSocket │    │   MongoDB   │    │   External  │
│  Connection │    │   Database  │    │   Services  │
│             │    │             │    │             │
│ • Real-time │    │ • Users     │    │ • Email     │
│ • Live      │    │ • Cameras   │    │ • SMS       │
│   Video     │    │ • Anomalies │    │ • Push      │
│ • Alerts    │    │ • Logs      │    │ • Storage   │
└─────────────┘    └─────────────┘    └─────────────┘
```

## 10. Security Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      SECURITY ARCHITECTURE                     │
└─────────────────────────────────────────────────────────────────┘

┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   User      │───►│   JWT       │───►│   Role      │
│   Login     │    │  Token      │    │  Validation │
└─────────────┘    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Password   │    │  Permission │
                    │  Hashing    │    │  Check      │
                    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Two-Factor │    │  Feature    │
                    │  Auth       │    │  Access     │
                    └─────────────┘    └─────────────┘
                           │                   │
                           ▼                   ▼
                    ┌─────────────┐    ┌─────────────┐
                    │  Session    │    │  Audit      │
                    │  Management │    │  Logging    │
                    └─────────────┘    └─────────────┘
```

---

*These diagrams provide a comprehensive view of the Security Surveillance System architecture and data flow patterns.* 