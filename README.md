# TrafikDigest — Parking-Induced Congestion Intelligence
**Built for the Gridlock Hackathon 2.0 · Bengaluru Traffic Police**

### The Operational Challenge
Currently, managing on-street illegal parking and spillover near commercial areas is reactive and patrol-based. Traffic police lack a clear heatmap correlating parking violations with actual congestion impact, making it difficult to prioritize enforcement zones effectively.

### Our Solution
TrafikDigest is an AI-driven parking intelligence dashboard built specifically for the Bengaluru Traffic Police. Instead of relying on pre-defined ward boundaries, our prototype uses **DBSCAN density clustering** on raw GPS coordinates to let real-world congestion hotspots emerge organically from the traffic data.

### The Congestion-Impact Algorithm
Every detected hotspot is assigned a priority score (0–100) combining four validated proxies derived from parking-violation data:
1. **Density (40%):** The log-scaled violation count within the cluster (raw illegal parking volume).
2. **Peak-Hour Share (25%):** The percentage of violations occurring during commute rush windows (8–11 AM, 5–8 PM IST).
3. **Severity (20%):** Weighted by obstruction type (e.g., main-road parking scores higher than footpath parking).
4. **Persistence (15%):** The percentage of active days, distinguishing chronic structural chokepoints from one-off events.

### Tech Stack & Architecture
* **Frontend:** HTML5, CSS3, Vanilla JavaScript
* **Mapping & Visualization:** Leaflet.js, Chart.js
* **Machine Learning / Data Processing:** Python, DBSCAN clustering, Scikit-learn (Models included in `/models` as `.pkl` files)

*Note: For the purpose of a zero-latency hackathon demonstration, the outputs of our ML models have been localized as JSON variables within the `/data` directory to power the dashboard dynamically without requiring a local database setup.*

### Instructions to Run
1. Clone or download the repository.
2. Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, Safari).
3. No local server installation or database setup is required.
