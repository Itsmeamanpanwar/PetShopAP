# PetShopAP — Dr. Ashok Panwar Veterinary Clinic, Pet Store & Accessories

This is a website built for my father's business — built with Antigravity, designed using Stitch by Google.

Full-stack web application built for **Dr. Ashok Panwar** (**+91 9837282800**).

## Features
- **Client Storefront (`/`)**
  - Warm editorial design personalized for Dr. Ashok Panwar (`+91 9837282800`, call & WhatsApp actions).
  - **Adopt & Buy Pets**: Filter by Adopt (₹0), Buy/Rehome, Dog, Cat, Rabbit. **All-India safe delivery**.
  - **Accessories Shop**: Filter by category, real-time stock indicator, slide-over shopping bag synced with backend. **Free shipping threshold & All-India delivery**.
  - **Veterinary Services**: Home visits, vaccinations, grooming, deworming, dental/senior care, emergency care. **Strict 200 km range check** (both client UI and server-side validation via Haversine distance).
- **Login & Registration (`/login`)**
  - Client Login (supports email or 10-digit Indian phone number)
  - Client Sign Up
  - Dr. Ashok Panwar Admin Login tab
- **Client Account Hub (`/account`)**
  - View Accessory Orders, Pet Adoption/Buy Requests, Veterinary Service Bookings (with distance), Saved Cart, and update Profile/Address.
- **Dr. Ashok Panwar Admin Panel (`/admin`)**
  - **Overview & Live Activity Feed**: Revenue, pending orders/inquiries/bookings, active carts waiting to checkout, full filterable activity feed.
  - **Pets Manager**: Add, upload photo, quick-edit price, toggle status (`Available`, `Reserved`, `Adopted`, `Sold`), full edit & delete.
  - **Accessories Manager**: Add, upload photo, inline price & stock adjustment, edit & delete.
  - **Services Manager**: Add, upload photo, inline fee adjustment, edit & delete.
  - **Orders, Live Carts, Pet Inquiries, Service Bookings & Clients Directory**: Status workflows, Call & pre-filled WhatsApp links, care reminder logger.
  - **Clinic Settings & Security**: Configure Dr. Panwar's name, phone, clinic address, **base city (recalculates the 200 km service radius)**, shipping fees, and change admin password.

## Quick Start
Requires Node.js 18+ (zero external npm dependencies needed).

```bash
npm start
```

Open:
- Storefront: `http://localhost:3000/`
- Login Page: `http://localhost:3000/login`
- Client Account: `http://localhost:3000/account`
- Admin Panel: `http://localhost:3000/admin`

## Initial Demo Credentials
- **Admin (Dr. Ashok Panwar)**: `admin@petshopap.in` (or phone `9837282800`) / Password: `panwar2026` *(change inside Admin → Clinic Settings → Change Admin Password)*
- **Demo Client**: `ananya@example.com` / Password: `client123`

All data is persisted automatically in `data/store.json`.
