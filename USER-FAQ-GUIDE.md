# BuildFlow-ERP — Easy FAQ & Operations Guide (For Non-Accountants)

Welcome! You do **not** need an accounting degree to run **BuildFlow-ERP**. This guide explains every everyday task and GST/business term in plain, simple English.

---

## 1. Plain-English Dictionary (Accounting Terms Made Simple)

| Term in BuildFlow-ERP | What It Means in Everyday Shop / Business Language |
| :--- | :--- |
| **Warehouse** | Any physical place where you keep stock — your main shop, godown, shed, or project site. |
| **Stock Ledger** | A permanent passbook of every item coming IN or going OUT. Like a bank passbook, old lines are never erased; mistakes are fixed with a reversing entry. |
| **Delivery Challan** | The dispatch slip that physically sends items out of your warehouse and reduces stock. It is **not** a GST money bill yet. |
| **Tax Invoice (GST Bill)** | The official GST money bill you give your customer to request payment. |
| **Quotation / Estimate** | A price quote you send before an order is confirmed. It does **not** reduce stock or add GST until you convert it to a Challan or Bill. |
| **Receivable (Dr)** | Money your **customers still owe you** for unpaid bills. |
| **Payable (Cr)** | Money **you still owe your suppliers** for unpaid purchases. |
| **CGST + SGST** | GST split 50/50 when you and your customer are in the **same state** (e.g. both in Chhattisgarh or both in Karnataka). |
| **IGST** | Single combined GST charged when you and your customer are in **different states**. |
| **ITC (Input Tax Credit)** | GST you already paid when **buying** stock. At month-end, subtract your Purchase ITC from the GST you collected on Sales — you pay only the balance to the government! |
| **GSTR-1 vs. GSTR-3B** | **GSTR-1** is the detailed list of all your sales bills. **GSTR-3B** is the monthly summary showing Sales GST minus Purchase ITC = Net GST to pay. |
| **Credit Note** | A GST document that **reduces** a customer's bill (for example, when they return damaged goods or you give an extra discount after billing). |
| **Debit Note** | A GST document that **increases** a customer's bill (for example, if you accidentally billed a lower rate). |
| **HSN / SAC Code** | A 4, 6, or 8-digit government code identifying the product type (required on GST bills and E-Way Bills). |
| **COGS & Gross Margin** | **COGS** = what you originally paid to buy the items you sold. **Gross Profit** = Sales (without GST) minus COGS. |
| **Weighted-Average Cost** | If you bought 10 panels at ₹100 and 10 panels at ₹200, your average cost is ₹150. BuildFlow-ERP computes this automatically to value your remaining stock. |
| **Rule 55 Challan** | A special GST delivery challan used when one big project or kit is delivered in multiple trucks/batches. |

---

## 2. Getting Started & Daily Operations FAQ

### Q1. I am opening BuildFlow-ERP for the first time. Where do I start?
Follow the **7-Step Onboarding Wizard** under **Setup & Admin → Initial Setup & Updates**:
1. Enter your business name, GSTIN, address, 6-digit PIN code, and bank/UPI details (**Company & Plan**).
2. Add at least one **Warehouse** (godown/store).
3. Add your **Items** (or upload an Excel/CSV file).
4. Enter your **Opening Stock** (or scan your first supplier purchase bill).
5. You are ready to create Quotations, Challans, and GST Bills!

### Q2. Can I use BuildFlow-ERP on my Android phone and Lenovo tablet?
**Yes.**
- On **phones**, a 5-button bottom bar (**Home, Inventory, Purchases, Sales, More**) lets you operate with one thumb, and wide tables automatically turn into clean stacked cards.
- On **tablets & desktops**, you get a collapsible sidebar, 44px touch buttons, and frozen table headers.

### Q3. What if my Wi-Fi or mobile internet stops working?
A red **Offline** banner appears at the top. You can still view screens already loaded in your browser, but wait until internet reconnects before saving new bills, challans, or stock movements.

### Q4. How do I quickly find an old bill, customer, or help answer?
- Type anything in the top **Search** box (even with typos, like `shre solr` or `inv 12`) to jump straight to the record.
- Tap **☆ Pin screen** in the quick strip to pin screens you open every day.
- Open **Setup & Admin → Help & Guide** and type a full question in plain English (e.g., *"How do I move stock between two godowns?"*).

---

## 3. Stock, Warehouses & Purchases FAQ

### Q5. How do I enter a supplier purchase bill without typing every line?
Go to **Purchase & Stock → Purchase (Intelligent Upload)** and tap **Intelligent upload (Excel, CSV, photo or PDF)**. Upload a clear photo or PDF of the supplier's bill. AI reads the supplier name, GSTIN, items, HSN, quantities, and GST%. Review the numbers and tap **Approve & save entry**—your stock increases immediately.

### Q6. How do I move items from one godown to another?
Open **Purchase & Stock → Stock Ledger** and scroll to **Transfer stock between warehouses (atomic)**. Pick the **From warehouse**, **To warehouse**, **Item**, and **Quantity**, then tap **Transfer stock**. Both godowns update together in one safe step.

### Q7. Why did the app stop me from dispatching more stock than available?
BuildFlow-ERP uses **Atomic Stock Balances** to prevent two staff members from accidentally selling or dispatching the same stock twice. If your Platform Owner has enabled **Allow negative stock (with exception)**, you can override a short-stock warning by ticking the self-approval box and typing a reason.

### Q8. How do I know when an item is running low?
Edit any item under **Masters → Items** and fill in **Reorder level / min stock** (for example, `10`). Whenever total available stock drops to 10 or less, it appears automatically in the **Low Stock Alerts** box at the top of **Stock Ledger** and on your **Home Dashboard**.

---

## 4. Sales, GST Billing & Payments FAQ

### Q9. What is the difference between Quotation, Challan, and GST Bill?
1. **Quotation:** Price offer to the customer (no stock deduction, no GST liability).
2. **Delivery Challan:** Sends physical goods out of your warehouse (deducts stock immediately).
3. **GST Bill (Tax Invoice):** Official money bill with GST calculation (creates customer receivable and shows in GSTR-1 / GSTR-3B).
*Tip: You can convert a Quotation into a Challan or Bill in 1 tap!*

### Q10. A customer paid only part of their bill (e.g. ₹20,000 out of ₹50,000). How do I record it?
Open the bill under **Sales & Dispatch → GST Bills & Notes**, scroll to **Record payment**, enter `20000`, pick **UPI / NEFT / Cash / Cheque**, enter the UTR/reference, and tap **Add payment**. The bill automatically marks itself **Partial** and tracks the remaining ₹30,000 balance.

### Q11. How do I remind customers who have not paid on time?
Open **Reports & Audit → Business Reports → Payments & Receivables**. The **Receivables Aging** card groups unpaid bills into **0–30, 31–60, 61–90, and 90+ days** and highlights overdue customers. Tap the **WhatsApp** button beside any customer to send a polite, pre-filled payment reminder with their exact pending balance.

### Q12. I made a mistake on a GST bill — how do I fix it?
- If the bill is **unpaid** and needs to be voided, an Admin or Manager can tap **Cancel bill** (never deleted, kept cleanly in records with zero GST).
- If the customer **returned some items** or you gave a **discount after billing**, open the bill and tap **+ Credit Note** so your GST and customer ledger adjust legally.

### Q13. When do I need an E-Way Bill?
Generally whenever goods worth **₹50,000 or more** (or your state's configured threshold) move by road. Enter the **Vehicle number** and **Distance (km)** on the bill or challan, download the **NIC JSON**, upload it to the official GST E-Way Bill portal, and paste the 12-digit E-Way Bill number back into BuildFlow-ERP to track its expiry.

---

## 5. Reports, CA Filing, Staff & Safety FAQ

### Q14. What do I send to my CA every month for GST filing?
Open **Reports & Audit → Compliance Reports → GST & Statutory (GSTR-1/3B)**, pick the month's dates, tap **Apply period**, and tap:
- **Download GSTR-1 CSV** (sales list)
- **Download GSTR-3B CSV** (sales GST vs. purchase ITC summary)
- **Download Tally XML** (if your CA imports into TallyPrime)

### Q15. How do I check if my business is making a profit?
Open **Reports & Audit → Business Reports → Business Summary & Stock** and view the **Profit & Margin Analysis — Trading P&L** card. It shows Net Sales (without GST), Estimated Purchase Cost (COGS), Gross Profit, and Margin % for every item.

### Q16. Will my staff see my business profit or delete my data?
- **No.** Warehouse Keepers only see stock and dispatches; Bill Desk staff only see invoices and collections; CAs have read-only tax and audit access.
- Staff can **never** hard-delete bills, challans, stock movements, or audit logs.

### Q17. How do I keep my data backed up and verify it?
Open **Setup & Admin → Backup** and tap **Download full backup now** (all 28 collections saved into one `.json` file with a SHA-256 fingerprint). To double-check any backup file on your tablet, select it under **Verify a Backup File (Read-Only Integrity Check)** and tap **Verify backup file**.

### Q18. What happens if my BuildFlow-ERP subscription expires?
**Your business data is NEVER deleted.** After a 5-day grace period, the app switches to read-only mode so you can still view all records and download full backups anytime. Once you renew under **Setup & Admin → Subscription & Billing**, full access resumes immediately.


---

## 3. First-Time Setup: Registering as Platform Owner & Creating Your First Organisation

Follow these steps once on a fresh **BuildFlow-ERP** Firebase project (`buildflow-erp-2caa6`, 100% free Spark plan — no credit card required):

1. **Confirm Firebase Console Setup:**
   - **Authentication → Sign-in method:** Enable **Email/Password**.
   - **Authentication → Settings → Authorized domains:** Add `buildflow-erp.pages.dev`.
   - **Firestore Database → Rules:** Publish the latest `firebase/firestore.rules` (Version 10).
2. **Register as Platform Owner (One-Time Bootstrap):**
   - Open `https://buildflow-erp.pages.dev` in Chrome (Incognito recommended on first visit to bypass old cache).
   - Because the database is empty, you will see **"Your name (first-time setup only)"** and the button **`Create platform owner`**.
   - Enter your Name, your Owner Email, and a strong Password (min 6 chars), then tap **`Create platform owner`**.
   - You are logged straight into the **Platform Console** (`Organisations`, `SaaS & Plans`, `Access report`, `Help`).
3. **Create Your First Organisation (Company) for Live Use:**
   - On the **Organisations** tab, under **New organisation (customer)**, enter:
     - **Organisation name** (e.g. your construction company name)
     - **Web page name** (e.g. `BuildFlow-ERP`)
     - **Admin name** and **Admin email** *(use a **different email** from your Platform Owner email, because each Firebase Auth email can belong to either Platform Owner or one Organisation)*
   - Under **Modules purchased**, tick:
     - **Construction Management** *(automatically enables Warehouse, Inventory, Purchase, Sales & Billing)*
     - **Builder & Real Estate** *(tick if you are a property developer selling flats/units/plots)*
     - **Reports & dashboards** and **User management**
   - Tap **`Create organisation`**.
4. **Activate & Start Using Your Organisation:**
   - Firebase automatically emails a **Password Reset link** to the Admin email (check Spam/Promotions if not in Inbox). The Org Admin clicks that link to set their password and log in directly.
   - As Platform Owner, you can also tap **`Open / Enter`** on your organisation card anytime to configure Company Details, create Projects & Sites, and invite your team (returning to Platform Console via **`← Platform`**).

---

## 4. Construction & Builders Plain-English Dictionary

| Term in BuildFlow-ERP | What It Means on Site & in Accounts |
| :--- | :--- |
| **BOQ (Bill of Quantities)** | Complete itemized list of construction works with allowed quantities, unit costs (Material/Labour/Equipment/Overhead), and client billing rates. |
| **Variation Order (VO)** | Maker-Checker approved scope change for Extra Items, Quantity Revisions, or Rate Revisions after the baseline BOQ is locked. |
| **Auto-Linked Site Warehouse** | Every Construction Site automatically creates a native `[SITE]` Warehouse inside BuildFlow-ERP's single stock ledger (zero duplicate inventory). |
| **DPR (Daily Progress Report)** | Daily log of site activity, executed qty, labour count, weather, and `<80 KB` photo / Google Drive link. Supports **Unsynced Local Drafts** when signal drops. |
| **MB (Measurement Book) & IS 1200** | Civil measurement record (`Nos × L × B × H`) with negative deductions for door/window openings. Approved MBs sync to BOQ and feed RA Bills. |
| **RA Bill (Running-Account Bill)** | Interim bill generated strictly from Approved, Unbilled MB entries. Client RA posts to **GST Bills**; Contractor RA posts to **Expenses**; billed MBs lock permanently. |
| **Mobilisation Advance** | Upfront advance paid/received to mobilize site work, automatically recovered as a % of each RA Bill up to the remaining advance balance. |
| **Retention Money & Cap** | Security % held back from RA Bills (capped at contract limit) and released after defect-liability period. |
| **TDS (Sec 194C / 194J / 206AA)** | Configurable income tax deduction on contractor bills (1% / 2% / 10% / 20% / Exempt) — **must be validated by your Chartered Accountant** before filing. |
| **Maker-Checker Control** | Database-enforced segregation of duties: the user who submits a record (`Maker`) can never approve or certify their own record (`Checker`). |
| **NCR & Snag Register** | **NCR** = failed Quality Checklist requiring verified corrective action by a different engineer. **Snag** = flat/site defect marked `Rectified` by contractor and `Closed` by Site Eng/PM. |
| **Carpet vs. Saleable Area** | Carpet area is usable interior space; Saleable area includes walls & common areas and drives unit pricing and proportional construction cost allocation. |

---

## 5. Construction & Builder Operations FAQ (Builds 1–7)

### Q5. Who can see sensitive project budgets, BOQ cost rates, and Work Order rates?
Only **Organisation Admin, Project Manager, Purchase Manager, Accountant, Manager, and CA**. BuildFlow-ERP stores operational records (`c_projects`, `c_boq_items`, `c_work_orders`) separately from financial documents (`c_project_financials`, `c_boq_rates`, `c_work_order_rates`, `c_ra_bills`, `c_equipment_costs`) so **Site Engineers, Site Supervisors, Storekeepers, Contractors, and Builder Sales Executives** are blocked at the Firestore database level from reading sensitive costs.

### Q6. How do I stop a Site Engineer or Contractor from seeing other projects?
Go to **Setup & Admin → User Management**, tap **Permissions** next to that user, tick only the projects they should access under **Assigned Construction Projects**, and tap **Save permissions**.

### Q7. How does BuildFlow-ERP prevent duplicate RA billing or double-booking of a flat?
- **RA Billing:** Certifying an RA Bill runs an atomic Firestore transaction that verifies every selected MB entry is `approved` and unbilled, posts to GST Bills or Expenses, and stamps `clientRaBillId` / `contractorRaBillId` (Firestore rules forbid overwriting it).
- **Builder Unit Booking:** Booking a flat runs an atomic transaction that checks `status == 'AVAILABLE'` and `bookingId == null`, locking the unit immediately so two sales executives cannot sell the same flat.

### Q8. How do I handle site photos and drawings without upgrading to a paid Firebase plan?
- Attach quick site photos (DPR, MB, Snags) via the photo button — BuildFlow-ERP compresses them automatically under **80 KB** right in your browser.
- For high-resolution architectural/structural GFC drawings and HD photos, upload them to free **Google Drive** (15 GB) and paste the share link into the **Drawing Register** or DPR/MB link box.

### Q9. Where do I download all 10 Construction & Builder reports?
Open **Reports & Audit → Construction & Builder Reports**, pick either **All Accessible Projects (Consolidated)** or a single project, choose any of the 10 report tabs, and tap **Export CSV** or **Print / Save PDF**.
