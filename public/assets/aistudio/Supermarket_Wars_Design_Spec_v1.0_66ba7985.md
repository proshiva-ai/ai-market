# SUPERMARKET WARS
## Game Design & Simulation Specification

**Document version:** 1.0  
**Status:** Proposed design baseline  
**Project type:** 3D economic simulation / AI-agent competition  
**Presentation layer:** Three.js  
**AI interaction:** Manual file input/output — no in-game AI API calls  
**Budget target:** $0 for the first playable version

---

## 1. Product vision

**Supermarket Wars** is a 3D business simulation in which three independent AI agents operate competing grocery supermarkets on the same city street. Each agent acts as a store owner: it chooses prices, orders stock, manages workers, spends on marketing, reacts to local events and decides whether to expand.

The player is the experiment operator and spectator, not the owner of any store. The player creates a simulation, gives each AI its own decision file, imports each AI's response file, and watches the simulation resolve those decisions in a shared economy.

The central question is:

> Given the same starting conditions, information and economic events, which AI makes the strongest sequence of business decisions?

The game should make the answer observable. It must show not only who wins, but **why**: which decisions changed demand, margin, reputation, stock availability, cash flow and long-term business value.

### Design pillars

1. **AI decides; the simulation calculates.** AI agents propose business actions. The game engine is the only authority that changes money, inventory, customers, staff or the world.
2. **Fair competition.** Every agent starts with equal resources and receives equivalent information. Private information belonging to one store is never placed in another store's brief.
3. **A living shared market.** The stores compete for the same customers, suppliers, workers and locations. Events affect the whole town or clearly identified districts.
4. **Simple manual interface.** Download a file, give it to an AI, upload the returned file. No accounts, API keys, backend orchestration or paid inference are required for the MVP.
5. **Replayable experiments.** A saved random seed and ruleset should reproduce the same world events and customer conditions, allowing fair model comparisons.
6. **Readable spectacle.** The 3D city makes the competition enjoyable to watch, while clear business panels make it possible to understand the numbers.

---

## 2. Goals, non-goals and constraints

### Goals

- Run three independently managed grocery stores in one shared city.
- Let each AI make decisions through a strict JSON file contract.
- Simulate customers, baskets, demand, prices, inventory, suppliers, staffing, wages, marketing, reputation and events.
- Show stores operating in a 3D Three.js environment.
- Keep all simulation rules and financial calculations deterministic for a given seed and ruleset.
- Record every submitted decision and its outcome.
- Provide a useful first playable build without paid API usage.

### Non-goals for the first version

- No built-in AI chat, automatic model calls or agent-to-agent messaging.
- No multiplayer or online leaderboards.
- No player-controlled store.
- No detailed supply-chain logistics between warehouses, trucks and individual shelves.
- No realistic tax, accounting, legal or employment simulation.
- No procedural city builder; the first city is a designed test map.
- No promise that an AI model is objectively intelligent based on one run. Results must be repeatable and tested across seeds.

### Constraints

- Three.js is the 3D rendering foundation.
- The file workflow is the primary AI interface.
- The first release should work locally in a desktop browser.
- The game must not depend on a paid server or paid AI API.
- Existing project tooling should be preserved where possible; this document does not require replacing the current project stack.

---

## 3. Product approach and alternatives

| Approach | How it works | Advantages | Trade-offs |
|---|---|---|---|
| Direct API integration | The game sends prompts to model APIs and receives decisions automatically. | Convenient once configured; supports unattended tournaments. | Requires API credentials, provider integration, network handling and potentially paid usage. It also couples the game to model providers. |
| **Manual file bridge — selected** | The game exports an input JSON for each store. The operator gives each file to an AI and imports the AI's output JSON. | $0 API spend; provider-neutral; easy to inspect; supports ChatGPT, Gemini, Claude, NVIDIA-hosted models or local models that can read and write JSON. | Requires human handoff between rounds. |
| Scripted strategy agents | Built-in rules control stores without an LLM. | Fast, reproducible and useful as a control group. | Does not test external AI reasoning. |

**Selected approach:** Manual file bridge for the first release. Keep the file format stable and provider-neutral. A future direct API adapter may use the same request and response contract, but it is explicitly outside the MVP.

### Two experiment modes

- **Model Benchmark:** Give each model the same neutral instructions, same information, same decision limits and same scenario. Do not add a personality advantage to any one model. This mode compares models as fairly as practical.
- **Strategy Sandbox:** Allow different strategy briefs, risk preferences or personalities. This is for entertaining experiments, not clean model benchmarking.

Do not mix these modes in one leaderboard. A different strategy prompt can change the outcome as much as a different model.

---

## 4. Simulation format

### Default season

| Setting | Proposed default | Notes |
|---|---:|---|
| Competitors | 3 AI-run supermarkets | Alpha, Beta and Gamma are neutral working names. |
| Duration | 10 in-game years | Configurable before starting. |
| Decision interval | 1 quarter | 4 decisions per year; 40 decision rounds per season. Monthly mode may be added later. |
| Starting cash | $100,000 per store | A prototype assumption inspired by the referenced format; configurable. |
| Starting outlets | 1 per store | Same site quality and customer access at the beginning. |
| Starting staff | 4 employees per store | Configurable; identical across competitors. |
| Starting reputation | 3.5 / 5 | Same for all stores. |
| Starting product range | 30 SKUs | Shared catalog and supplier terms. |
| City seed | Operator-selected integer | Same seed means the same event and demand sequence. |
| Currency | USD in the starter scenario | Currency and display format should be configurable. All internal money values use integer minor units. |

These are **design defaults**, not immutable rules. The experiment setup screen should let the operator change them before a season begins. A saved season must preserve the exact values it started with.

### Why quarterly decisions

The inspiration uses periodic business decisions. A quarterly turn keeps the same strategic feel while avoiding 360 manual AI exchanges in a 10-year season. Each AI receives one new brief per quarter. The simulation engine then resolves the quarter in smaller daily or weekly steps without asking the AI to decide every customer interaction.

### Round lifecycle

1. **Prepare:** The engine freezes the current quarter's opening state.
2. **Generate:** Export one private decision brief for each store.
3. **Decide:** The operator submits each brief to its chosen AI agent.
4. **Import:** The operator uploads the three AI response files.
5. **Validate:** The engine checks file identity, schema, action limits and available resources.
6. **Confirm:** Show a decision preview for each store before execution.
7. **Resolve:** Apply management decisions and simulate the quarter.
8. **Report:** Produce a quarter report, update the timeline and prepare the next round.

The simulation clock is paused while responses are missing or invalid. A season cannot silently advance with an absent AI decision.

---

## 5. The three competing businesses

The initial map contains three separate supermarkets on the same commercial strip. They share the same town, customer pool, suppliers and event calendar.

### Store identities

| Store | Working color | Default identity label | Notes |
|---|---|---|---|
| Alpha | Teal | Store Alpha | Color is a visual identifier only; no strategic advantage. |
| Beta | Blue | Store Beta | Color is a visual identifier only; no strategic advantage. |
| Gamma | Orange | Store Gamma | Color is a visual identifier only; no strategic advantage. |

The store names, colors and logos are cosmetic. Do not encode a bonus or hidden preference into a store identity.

### Each AI controls

- Retail prices for products it is allowed to sell.
- Purchase orders by product and approved supplier.
- Staffing target and wage offer within published limits.
- Marketing budget and supported campaign channels.
- Store operations settings such as service investment and opening hours, if enabled.
- Product assortment decisions, if enabled for the scenario.
- Expansion requests when the store meets the published cash, site and permit requirements.

### Each AI does not control

- Customer preferences or customer decisions.
- Supplier stock availability or supplier prices.
- Weather, economic events or competitor decisions.
- The scoring system, random seed or simulation clock.
- Other stores' private financial or inventory data.
- The simulation code or validation rules.

---

## 6. The city and customer simulation

### City layout

The first city should be a compact, readable test district rather than a huge map. It contains:

- Three supermarket plots on one commercial street.
- Residential blocks that generate different customer groups.
- A small office or school district to create weekday demand patterns.
- A shared supplier delivery point or market depot.
- A few expansion plots that can become available through events or rules.
- Roads, pavements, crossings, parking and simple street furniture.

The layout must make it easy to see that the stores compete for the same market. Distances should matter, but no store should receive a hidden starting advantage.

### Customer groups

Customers are simulated agents, not LLMs. Each customer has a small set of attributes:

- Home or work district.
- Budget range.
- Shopping frequency.
- Product preferences.
- Price sensitivity.
- Quality sensitivity.
- Travel-distance tolerance.
- Brand familiarity and loyalty.

Use a small number of transparent customer segments in the first build. Example segments include budget shoppers, convenience shoppers, quality-focused shoppers and family basket shoppers. Segment definitions are visible in the design/configuration data, not secretly changed mid-season.

### Store-choice model

A customer chooses whether and where to shop based on a documented score. A practical first version can combine:

- Price fit for the customer's basket.
- Product availability.
- Travel distance.
- Store reputation and recent service quality.
- Familiarity or loyalty.

The score should be normalized so that one variable cannot accidentally dominate the others. The weights should be configurable per scenario and identical for all stores. Add a small seeded random factor to avoid every identical customer making exactly the same choice.

### Shopping and checkout

A shopping visit should:

1. Generate a basket from the customer's needs and preferences.
2. Check product availability.
3. Purchase available items at the store's current price.
4. Record substitutions or missed items where relevant.
5. Add revenue, cost of goods sold and customer experience effects.
6. Update inventory, waste and reputation signals.

A customer may leave without buying when the desired basket is unavailable or too expensive. Turning customers away should reduce satisfaction more than a minor price mismatch, but exact effects must be documented and tunable.

---

## 7. Product catalog, inventory and suppliers

### Starter catalog

Use approximately 30 SKUs grouped into categories such as:

- Fresh produce.
- Dairy and eggs.
- Bakery.
- Pantry staples.
- Drinks.
- Household essentials.

The first version needs enough products for meaningful pricing and stock decisions, not a complete real-world supermarket catalog. Every SKU should have a stable ID, display name, category, unit, shelf-life class, base wholesale cost, reference retail range and supplier options.

### Inventory rules

- Inventory is counted in whole units or defined package units.
- A purchase order uses the store's cash or available credit only if credit is enabled.
- Stock becomes available after a defined delivery delay.
- Products with shelf-life can expire and create waste.
- Inventory cannot fall below zero.
- Sales cannot exceed stock available at the moment of purchase.
- The game records lost sales when demand exists but stock is unavailable.

### Supplier rules

Suppliers are shared market actors. Each supplier has:

- Product availability.
- Unit cost.
- Minimum order quantity, if any.
- Delivery delay.
- Reliability score.
- Capacity that can be affected by a shortage event.

Supplier conditions are common knowledge in each decision brief. The game should not let one store secretly receive a better supplier quote unless the scenario explicitly tests negotiation.

### Inventory accounting

Track at minimum:

- Opening stock.
- Units ordered.
- Units received.
- Units sold.
- Units spoiled or written off.
- Closing stock.
- Inventory purchase cost.
- Lost sales due to stockouts.

---

## 8. Staff, operations and marketing

### Staff

Employees provide service and checkout capacity. Each worker has a defined wage cost per quarter and capacity contribution. In the response file, `wage_per_employee_minor_units` means one employee’s wage for the full quarter. Staffing too low creates queues and missed sales; staffing too high creates avoidable wage expense.

The initial staffing model can use one shared productivity number per worker. More advanced roles (cashier, shelf stocker, manager) are a later extension.

### Operations

Potential operating controls:

- Opening hours within scenario limits.
- Service or cleanliness investment.
- Training budget.
- Waste-handling policy.

Operational choices must have visible costs and explainable effects. Do not introduce invisible “quality points” that cannot be understood from reports.

### Marketing

The AI may allocate money to supported channels such as:

- Local flyers or neighborhood promotions.
- Digital/local advertising.
- Discounts or product campaigns.

Marketing spend should influence awareness or visits for a limited duration. It must not guarantee customers. Avoid counting a campaign as both a direct sale and a separate revenue bonus.

### Expansion

Expansion is a high-impact strategic action and should be difficult enough to require planning. A new outlet needs an available site, a minimum capital requirement, a setup cost, staffing and a delay before opening. The expansion cost and timing are shown in the decision brief.

For the MVP, expansion can be limited to one additional outlet per store. The engine must prevent an AI from opening a store on a site already purchased by another competitor.

---

## 9. Economy and town events

### Economic systems

- Inflation can change supplier costs and wages over time.
- Demand can shift by season, weekday, customer segment and local event.
- Supplier prices and availability can change.
- The town can grow or shrink through development and migration events.
- A competitor's pricing and stock decisions affect the same customer pool.

Avoid opaque economic magic. Each report should show the main drivers of a store's results.

### Event examples

| Event | Possible effects | Information policy |
|---|---|---|
| Neighborhood festival | Temporary increase in foot traffic and selected product demand. | Announced in the town bulletin before the affected period when it is a forecast event. |
| Supplier shortage | Lower availability or higher cost for selected products. | Announced when discovered; do not reveal hidden future details. |
| New apartment block | Adds customer demand near a district. | Town bulletin can announce construction and opening dates. |
| Recession | Lower discretionary budgets and higher price sensitivity. | Announced through an economic bulletin. |
| National chain opens nearby | Adds a competitor and changes market share. | Announced with a clear opening period and published characteristics. |
| Viral product trend | Temporary demand spike for a small set of products. | Revealed when it becomes public, not before. |

### Randomness and fairness

Use a seeded pseudo-random number generator for event selection and stochastic customer choices. The seed and event schedule are stored with the season. Do not use unseeded randomness in any calculation that affects experiment results.

For a controlled model comparison, run each model against the same seed set. A single lucky or unlucky season is not enough to declare a model the winner.

---

## 10. Financial model and scoring

### Core accounting values

Every store report must distinguish:

- Revenue.
- Cost of goods sold.
- Gross profit.
- Payroll.
- Rent and operating costs.
- Marketing.
- Waste and write-offs.
- Expansion and setup spending.
- Interest or financing costs, if debt exists.
- Net operating profit.
- Cash balance.
- Inventory value.
- Debt and liabilities.

The cash balance must reconcile from opening cash plus cash inflows minus cash outflows. Never display invented dashboard values; every displayed number must come from the simulation ledger.

### Scoreboard

Provide multiple views rather than hiding business trade-offs behind one score:

1. **Final cash:** cash in the bank at the end of the season. This is the closest match to the referenced video format.
2. **Final net worth:** cash + inventory liquidation value + permitted asset resale value - debt and liabilities.
3. **Cumulative operating profit:** total operating profit across the season.
4. **Customer satisfaction:** average satisfaction over the season.
5. **Market share:** share of completed grocery spend or visits in the shared market.

The season setup selects one primary trophy metric before the first round. Recommended default: **final net worth**, with final cash shown prominently beside it. This reduces the risk of treating unsold stock or unpaid debt as free wealth. To reproduce the referenced cash-only experiment, set the primary metric to final cash.

### Bankruptcy

A store may enter bankruptcy if cash falls below a configurable negative threshold or it cannot meet mandatory obligations. In the MVP, use a clear threshold and a simple result state. Bankruptcy ends that store's decision-making; the season can continue for the remaining competitors.

### Exploit prevention

- No purchases without enough funds or explicitly enabled credit.
- No negative prices, impossible staff counts or invalid supplier orders.
- A store cannot spend more than its available budget and scenario limits.
- Inventory, assets and liabilities are valued consistently at season end.
- End-of-season actions should not bypass the same rules used during the rest of the simulation.
- A decision cannot rewrite the scoring metric or game rules.

---

## 11. AI decision-file system

This is the most important product interface. It must be predictable, inspectable and boringly reliable.

### File exchange

For each quarter the game generates three independent request files:

- `Y01_Q1_ALPHA_request.json`
- `Y01_Q1_BETA_request.json`
- `Y01_Q1_GAMMA_request.json`

The operator gives each file to its assigned AI. The AI returns a response file with the same simulation ID, turn ID and store ID. The operator uploads the three response files into the game.

A convenience **Export all requests** option may package all three files in one ZIP. A response-file drop zone may accept the three outputs together. The underlying contract remains one request and one response per store.

### Request file contents

Each request includes:

- Schema version.
- Simulation ID, seed and quarter ID.
- Store ID and the store's private current report.
- Shared market and town bulletin.
- Public competitor information only.
- Product catalog and supplier options.
- Available cash, committed spending and permitted decision limits.
- Supported action list and exact JSON response shape.
- A short instruction telling the AI to return only a valid response JSON object.

### Response file contents

Each response includes:

- Schema version.
- Matching simulation ID, quarter ID and store ID.
- Structured decisions for prices, purchase orders, staffing, marketing, operations and expansion.
- A brief reasoning summary for the decision log.
- A short list of risks or assumptions.

The reasoning text is for the human decision log only. The engine executes structured decision fields, never free-text instructions.

### Manual interaction example

**Input:** `Y01_Q1_ALPHA_request.json`  
**Operator:** uploads it to the assigned AI.  
**AI output:** `Y01_Q1_ALPHA_response.json`  
**Game:** validates the file, shows a preview, then allows the operator to confirm and execute it.

### Validation rules

- Accept JSON only; never execute uploaded code, scripts, macros or embedded commands.
- Enforce a strict schema version.
- Verify simulation ID, store ID and quarter ID.
- Reject a response file from an old turn or a different store.
- Check all numeric values for valid ranges and integer minor-unit money values.
- Check purchase orders against supplier availability and cash limits.
- Check staffing, hours, locations and expansion actions against scenario rules.
- Reject duplicate imports using a unique response ID or turn/store key.
- Do not advance the quarter until all three required responses are valid and confirmed.
- Show a clear error and allow the operator to re-export the request or ask the AI to correct the response.

### Trust boundary

AI output is untrusted input. It must never be interpreted as code or allowed to call browser APIs, access files, change application settings or modify the world directly. The simulation engine validates and applies only known decision fields.

### Provider neutrality

The game does not need to know which AI wrote a response. Store model/provider labels as experiment metadata supplied by the operator. NVIDIA NIM can be one manually used provider, but the game must not require NVIDIA credentials or an NVIDIA SDK.

---

## 12. AI instruction design

All benchmark agents receive the same neutral instruction block. The only variable in a pure model benchmark should be the selected model, not a different prompt or strategy.

The instruction should tell the AI to:

1. Act as the CEO of the store identified in the request.
2. Use only facts included in that store's request file.
3. Optimize the selected season objective while considering survival and long-term effects.
4. Treat competitor data as public information only.
5. Make decisions within the supplied limits.
6. Return a single JSON object matching the required response schema.
7. Never claim that an action happened; the engine will validate and execute it.
8. Keep reasoning concise and separate from executable decision fields.

Do not require chain-of-thought or private internal reasoning. A short decision summary and key assumptions are enough for the experiment log.

### Model benchmark metadata

Record, where available:

- Provider.
- Exact model name or model ID.
- Prompt version.
- Date of the run.
- Optional model settings disclosed by the operator.

Do not infer model identity from response writing style. The operator labels it.

---

## 13. User experience and visual design

### Overall art direction

A bright, polished, stylized 3D business sim. The city should feel like a small miniature world, not a sterile spreadsheet and not a dark cyberpunk dashboard.

- 3D scene: clean stylized geometry, warm daylight, readable roads and storefronts, animated shoppers and delivery movement.
- UI: light paper-like panels, clear spacing, calm typography, rounded corners and restrained color.
- Motion: purposeful camera transitions, gentle storefront activity, readable event transitions and subtle feedback.
- Data: clear charts and labels; no fake activity, decorative metrics or unexplained scores.

### Suggested visual tokens

| Token | Value | Use |
|---|---|---|
| Canvas | `#F4F3EE` | Main UI background. |
| Surface | `#FFFFFF` | Panels and cards. |
| Ink | `#222831` | Primary text. |
| Muted | `#6D747D` | Secondary text. |
| Border | `#E4E2DA` | Dividers and panel edges. |
| Alpha | `#168F83` | Alpha store identity. |
| Beta | `#4278C7` | Beta store identity. |
| Gamma | `#E58A37` | Gamma store identity. |
| Success | `#37865D` | Validated or positive status. |
| Warning | `#C8892B` | Needs attention. |
| Error | `#C64B45` | Invalid file or failed action. |

Store colors are identifiers, not performance colors. Profit/loss states should use semantic indicators and remain distinguishable without color alone.

### Main simulation screen

| Screen region | Position | What it shows |
|---|---|---|
| Top bar | Full width, top | Season name, year/quarter, current stage and simulation controls. |
| City / stores rail | Left | Store selector, each store's file status and the town event feed. |
| 3D miniature city | Center, largest area | Three supermarket plots, roads, homes, shoppers and deliveries. |
| Store inspector | Right | Selected store's cash, revenue, profit, stock health, reputation and recent decisions. |
| Quarter timeline | Full width, bottom | Quarter progress, market events and recent simulation log. |

The city occupies the main visual area. The inspector is context-sensitive and updates when a store is selected. Do not cover the city with permanent dashboard cards.

### Main screen regions

**Top bar**
- Project/season name.
- Year and quarter.
- Current stage: Preparing, Waiting for AI, Validating, Ready to Run, Simulating or Report Ready.
- Speed controls only while the engine is simulating.
- Pause/resume and return-to-overview controls.

**Left rail**
- Three selectable stores and their status.
- Town event feed.
- Agent file status: Request exported, response missing, response valid or decision confirmed.

**3D viewport**
- City street and three storefronts.
- Shoppers, carts and delivery activity.
- Clickable stores.
- Camera presets: Overview, Street, Store Exterior and Store Interior.
- A selected-store outline or marker that is visible but not noisy.

**Right inspector**
- Selected store name and assigned AI label.
- Cash, revenue, profit, stock availability, reputation and market share.
- Recent decision and the effect of that decision.
- Expandable details for inventory, employees and marketing.

**Bottom timeline**
- Quarter progression.
- Recent decisions and events.
- A short simulation log with timestamps.

### Agent Workbench screen

The workbench is the central manual AI workflow. Keep the process linear and obvious:

1. Show three store rows, each with an **Export request** action.
2. Offer **Export all requests (.zip)** as a shortcut.
3. Display the assigned AI/model label for each store.
4. Provide one response-file upload target per store and an optional multi-file drop zone.
5. Show validation results immediately.
6. Show a decision preview before confirmation.
7. Enable **Run quarter** only when all three decisions are valid and confirmed.

Do not add API-key fields, provider login or a chat box to this screen.

### Results screen

- Winner and selected primary objective.
- Final cash and net worth for all stores.
- Cumulative profit, customer satisfaction and market share.
- Cash and net-worth timeline.
- Revenue, costs and margin trends.
- Decision timeline with major turning points.
- Event timeline so the operator can distinguish strategy from luck.
- Export season report as JSON/CSV; polished PDF report may be a later enhancement.

### Setup screen

- Season length.
- Decision cadence.
- Starting cash, staff, outlets and reputation.
- Currency.
- Product catalog preset.
- Scenario and city seed.
- Primary scoring objective.
- AI/model labels for Alpha, Beta and Gamma.
- Benchmark mode or Strategy Sandbox mode.

Once the first quarter is generated, changing setup values requires starting a new season or explicitly creating a new scenario version.

---

## 14. Three.js world presentation

### Visual scale

Use a compact city-block scale with the camera initially in an elevated three-quarter view. The player should recognize the three businesses immediately and be able to zoom into activity.

### Store exterior

Each supermarket needs:
- Distinct but comparable storefront identity.
- Visible entrance and windows.
- Store sign with name and store color.
- Parking or bicycle area where appropriate.
- Delivery/service access.
- Customer entrance/exit points.

### Store interior

The interior view may show:
- Aisles and shelves grouped by product category.
- Checkout area.
- Stocking activity.
- Customers selecting products.
- Visible shelf gaps when inventory is low.

Do not attempt to show an individual 3D object for every SKU in the first version. Use shelf category labels and simple product clusters. The simulation data remains authoritative.

### Animation rules

- Customer movement is a visual representation of simulated customer decisions.
- Do not animate a customer into a store if the economy engine did not record a visit.
- Delivery vehicles should appear only when a delivery is scheduled or received.
- Shelf stock visuals should reflect inventory bands (full, medium, low, empty).
- Animation can be simplified at high simulation speeds while all economic calculations remain accurate.

### Performance

- Keep simulation calculations independent from render frames.
- Use a fixed simulation timestep.
- Use instanced meshes or pooled objects for repeated shoppers, cars and products.
- Use level of detail and reduce nonessential animations when zoomed out.
- The UI must remain usable even if 3D animations are paused or reduced.

---

## 15. Technical architecture

### Recommended logical layers

| Layer | Responsibilities | Boundary |
|---|---|---|
| Presentation | Three.js world, camera, UI panels and charts. | Reads simulation state; never calculates business outcomes. |
| Application | Season setup, round controller, file workbench, import/export, validation preview and save/load. | Sends only validated commands to the simulation core. |
| Simulation core | Economy, customers, inventory, suppliers, staffing, marketing, events and scoring. | Owns all deterministic state transitions. |
| Data | Season state, ledger, event seed, decision log, product catalog, schema versions and save files. | Stores enough information to resume and reproduce a season. |

### Module boundaries

- **World renderer:** reads simulation state and renders the city. It must not calculate profits or change inventory.
- **Simulation core:** pure business and economic rules. It should not depend on Three.js or UI components.
- **Round controller:** coordinates the quarter lifecycle and prevents partial or duplicate execution.
- **File bridge:** creates request JSON, reads response JSON, validates schema and reports errors.
- **Ledger/reporting:** stores every money movement and generates consistent reports.
- **Save/load:** stores the full season state, decision files, event seed, settings and schema versions.

### Local-first storage

The first build can run without a backend. Use browser storage for convenient local saves and a season export file for backups and sharing. The season export must contain enough information to resume or reproduce a run. Do not rely on browser storage as the only copy of an important experiment.

### Implementation recommendation

Use the current project's existing framework and build tools where practical. Keep the simulation core in TypeScript if the project supports it. Use Three.js only for rendering and interaction. The file bridge should use standard browser file download and upload capabilities. Avoid adding a server solely to move JSON files between the operator and external AI tools.

---

## 16. Data model overview

Core entities:

- `Season`: configuration, seed, duration, score objective and current turn.
- `Store`: owner agent label, cash, reputation, locations, staff, inventory and operational settings.
- `Product`: SKU, category, unit, shelf-life, cost and retail limits.
- `Supplier`: product availability, price, delivery and reliability.
- `CustomerSegment`: demand weights, budget and preference parameters.
- `CustomerVisit`: chosen store, basket, purchase result and satisfaction effects.
- `Order`: supplier, SKU, quantity, cost, delivery date and status.
- `EmployeeState`: headcount, wage, productivity and staffing cost.
- `TownEvent`: event type, timing, affected area and effects.
- `DecisionRequest`: generated private brief and its identity fields.
- `DecisionResponse`: imported AI proposal and validation result.
- `LedgerEntry`: every financial inflow/outflow.
- `QuarterReport`: opening/closing values, KPIs and explanation drivers.

All entities that influence scoring must be serializable. Never use display strings as internal IDs.

---

## 17. Reliability, fairness and test design

### Required tests

**File contract tests**
- Valid response imports.
- Wrong store ID is rejected.
- Wrong quarter ID is rejected.
- Old schema is rejected with a useful message.
- Unknown fields are handled according to schema policy.
- Negative prices and impossible quantities are rejected.
- Overspending orders are rejected or flagged before execution.
- Duplicate response cannot execute twice.

**Economy tests**
- Cash ledger reconciles exactly.
- Inventory never becomes negative.
- Sales never exceed stock.
- No order is received before its delivery time.
- Supplier capacity is respected.
- Wage costs match active staffing and period length.
- Bankruptcy triggers at the configured threshold.

**Fairness tests**
- All stores receive equivalent starting resources.
- Same seed produces the same event schedule.
- Public competitor data is identical across briefs.
- A store's private data does not appear in a rival's brief.
- Store colors, names and map positions do not alter economic outcomes.

**Replay tests**
- Save and reload a season without changing outcomes.
- Re-run the same submitted decisions and seed to reproduce the same results.
- Run multiple seeds and report distribution, not only a single winner.

### Benchmark protocol

For a credible model comparison:

1. Freeze the ruleset and prompt version.
2. Give all models the same role and decision brief structure.
3. Use the same set of seeds for every model.
4. Randomize which model is assigned to Alpha, Beta or Gamma across repeat runs to detect map-position effects.
5. Run enough seeds to show whether results are stable.
6. Report median, mean and spread for the selected score, not just the best run.
7. Preserve request files, response files, model labels and event logs.

The first prototype can run one season for fun. Strong claims about which model is better require repeated controlled seasons.

---

## 18. MVP scope and build sequence

### Phase 1 — Economic prototype

- Create the season state and three stores.
- Implement a small product catalog, suppliers, customers, pricing, purchases, inventory and cash ledger.
- Implement one quarter of simulation without 3D detail.
- Add deterministic seed handling and a small report.

**Exit test:** the same seed and decisions produce the same ledger and quarter report.

### Phase 2 — Manual AI file bridge

- Generate one request JSON per store.
- Validate and import one response JSON per store.
- Add decision preview and confirmation.
- Prevent duplicate or mismatched imports.
- Add the three-agent round gate.

**Exit test:** three external AI response files can be imported and safely executed in one quarter.

### Phase 3 — Three.js city

- Build the compact city block and three stores.
- Connect store selection to the inspector.
- Show customer movement, shelves and deliveries based on simulation state.
- Add overview and store camera presets.

**Exit test:** visible activity agrees with recorded visits, deliveries and inventory state.

### Phase 4 — Full season and results

- Add inflation, events, staffing, marketing and expansion.
- Add quarter timeline, event log and results screen.
- Add season save/load and export.
- Add multiple-seed experiment setup.

**Exit test:** a complete 10-year season can be run, saved, resumed and reviewed.

### Explicitly later

- Direct NVIDIA or other provider API calls.
- Automatic unattended tournaments.
- More than three stores.
- More detailed employee roles and logistics.
- Multiplayer or online result sharing.
- Advanced city building and modding.

---

## 19. Acceptance criteria

The first complete release is considered usable when:

- The operator can create a new season with three identical starting supermarkets.
- The city renders in Three.js and all three stores can be selected.
- The operator can export separate request files for Alpha, Beta and Gamma.
- An external AI can read a request and return a valid JSON response.
- The game can import, validate and preview each response.
- The quarter cannot run until all three valid decisions are confirmed.
- Decisions change only the store assigned to that response.
- The economy resolves a quarter and records every financial movement.
- The results screen shows final cash, net worth, profit, satisfaction and market share.
- The same seed and the same decisions reproduce the same simulation result.
- The season can be saved and resumed without losing its decision history.
- No paid API, account or backend is required for the manual workflow.

---

## 20. Open design decisions for later review

These are intentionally configurable rather than hard-coded:

- Final currency and exact starter capital.
- Whether the primary trophy is final cash or net worth.
- Whether the first city is based on a real street layout or fully fictional.
- Exact product catalog, costs, shelf lives and supplier capacities.
- Exact customer-choice weights.
- Bankruptcy threshold and whether debt is enabled.
- Whether the first benchmark uses three different model families or repeats one model with controlled strategy prompts.

The MVP should use the defaults in Section 4 unless testing shows a clear problem.

---

## Appendix A — Example operator workflow

1. Open Supermarket Wars and create a 10-year season.
2. Assign a model label to Alpha, Beta and Gamma.
3. Click **Generate AI files**.
4. Send `Y01_Q1_ALPHA_request.json` to the Alpha AI, `Y01_Q1_BETA_request.json` to Beta and `Y01_Q1_GAMMA_request.json` to Gamma.
5. Save each AI's response as a JSON file using the required response format.
6. Drag the three response files into the workbench.
7. Review the validation and decision preview.
8. Click **Run quarter**.
9. Watch the city simulate the quarter.
10. Review the report and repeat for the next quarter.

## Appendix B — Example decision levers

| Lever | Example decision | Engine responsibility |
|---|---|---|
| Pricing | Set milk to 299 minor units. | Enforce allowed range and apply price to sales. |
| Purchasing | Order 120 units of milk from Supplier A. | Check supplier availability, cash and delivery delay. |
| Staffing | Set target headcount to 5 and wage offer to the allowed value. | Apply hiring capacity, wages and service effects. |
| Marketing | Spend 500 minor units on local promotion. | Deduct budget and apply time-limited awareness effects. |
| Operations | Allocate 200 minor units to training. | Deduct expense and apply documented productivity/service effects. |
| Expansion | Request site `LOT-02`. | Check cash, availability, cost and opening delay. |

## Appendix C — Design rule to protect the experiment

**The AI is a decision-maker, not an administrator.** It can propose business actions using the facts and options in its request file. It cannot alter the simulation rules, inspect another store's private data, execute code or declare its own outcome. The engine validates the proposal, records it, and determines what actually happens.
