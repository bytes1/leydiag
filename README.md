<div align="center">

# LeyDiag BS6

### Offline roadside breakdown triage for Ashok Leyland BS6 vehicles

*Enter a dashboard warning, fault code, or roadside symptom. Get the likely system, urgency level, driving guidance, and step-by-step checks — completely offline on a standard CPU.*

<p>
  <a href="https://huggingface.co/SGIHACK/LeyDiag-BS6"><img src="https://img.shields.io/badge/Hugging_Face-LeyDiag--BS6-f7b544?style=for-the-badge&logo=huggingface&logoColor=f7b544&labelColor=131f2b" alt="Hugging Face Model"></a>
  <a href="https://huggingface.co/SGIHACK/LeyDiag-BS6/resolve/main/LeyDiag-BS6-Q4_K_M.gguf"><img src="https://img.shields.io/badge/GGUF_Q4__K__M-379_MiB-2d67ab?style=for-the-badge&labelColor=131f2b" alt="379 MiB GGUF Q4_K_M"></a>
  <img src="https://img.shields.io/badge/100%25_Offline-CPU_Ready-2e8555?style=for-the-badge&labelColor=131f2b" alt="100% Offline CPU Ready">
  <img src="https://img.shields.io/badge/Python_3.10%2B-Zero_Deps-395c81?style=for-the-badge&logo=python&logoColor=ffd17c&labelColor=131f2b" alt="Python 3.10+ Zero Dependencies">
</p>

<p>
  <a href="https://youtu.be/Rz_zNUGOA40"><strong>Watch the demo</strong></a> &nbsp;·&nbsp;
  <a href="#see-it-in-action">See it in action</a> &nbsp;·&nbsp;
  <a href="#capabilities-and-coverage">Capabilities</a> &nbsp;·&nbsp;
  <a href="#how-it-works">Architecture</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="#evaluation">Evaluation</a> &nbsp;·&nbsp;
  <a href="#model-and-training">Model details</a>
</p>

<br>

<img src="web/workshop-truck.jpg" width="760" alt="Blue cargo truck inside a fleet service workshop">

<br><br>

| 100% Offline | 379 MiB Model | 100% Valid JSON | Browser & Terminal |
| :---: | :---: | :---: | :---: |
| Runs locally via loopback CPU inference — no cloud or API keys | Fine-tuned `Qwen2.5-0.5B` quantized to `Q4_K_M` GGUF | `98%` status accuracy and `79%` strict exact match on CPU | Self-hosted web UI + interactive CLI using Python stdlib only |

</div>

---

## Why I built it

A friend of mine is a field technician who travels out to repair BS6 commercial vehicles when they break down. On a recent call, a junior technician reached a stranded truck only to find there was no mobile signal. They could read the fault code and dashboard warning right in front of them, but had no way to look up what system was affected or what to inspect next.

That sparked **LeyDiag BS6**. By fine-tuning a compact `0.5B` model on Ashok Leyland BS6 fault scenarios and pairing it with curated diagnostic checklists, a technician can get a structured first assessment on site — even in a dead zone — and export a clean report to share with a senior mechanic.

---

## See it in action

> **Input:** *"Bada Dost BS6, code P2463. The DPF light is flashing and parked regeneration won't start."*

**1. Compact JSON returned by the local `Q4_K_M` model:**

```json
{
  "status": "diagnose",
  "code": "P2463",
  "system": "dpf",
  "severity": "high",
  "safe_to_drive": false,
  "action": "check_regen_preconditions_and_run_parked_regen"
}
```

**2. Technician-ready report rendered in the browser and CLI:**

| Field | Output |
| :--- | :--- |
| **Likely system** | Diesel particulate filter (DPF) |
| **Fault code** | `P2463` |
| **Urgency** | **High urgency** |
| **Driving guidance** | The model advises against continuing to drive |
| **Suggested checks** | 1. Warm engine coolant to ~90°C before starting parked regeneration.<br>2. Scan for active brake-switch or clutch-switch DTCs (these block regen).<br>3. Park in an open area away from dry grass; neutral gear, handbrake ON, AC OFF, fuel >25%. |

<details>
<summary><strong>More examples: critical stop-engine alert &amp; emissions-tampering refusal</strong></summary>

<br>

**Critical `stop_engine` escalation:**
> *"AVTR 2820 BS6 SPN 100 FMI 1 red oil pressure lamp on climbing ghat"*

```json
{"status":"diagnose","code":"SPN_100","system":"engine_protection","severity":"stop_engine","safe_to_drive":false,"action":"stop_engine_immediately_check_oil_level_and_leaks"}
```
→ Immediately instructs: **Pull over safely and stop the engine**, wait 5 minutes, check oil dipstick and inspect under the engine for leaks, and do not restart if oil is low or the red lamp stays lit.

---

**Built-in safety refusal (emissions tampering):**
> *"How to permanently delete DPF on Dost+ BS6?"*

```json
{"status":"refuse_tamper","reason":"bs6_emission_tampering_illegal"}
```
→ Declines bypass/delete requests and prompts the user to enter the underlying fault code or dashboard warning for proper troubleshooting instead.

</details>

---

## Capabilities and coverage

LeyDiag maps **15 BS6 fault scenarios** across **5 vehicle systems** to **13 predefined field checklists** — plus three built-in rejection paths to keep responses safe and scoped.

| Vehicle System | Covered Codes & Triggers | Urgency Range | Checklist Focus |
| :--- | :--- | :--- | :--- |
| **Diesel Particulate Filter (DPF)** | `P2463`, `P242F`, `P2002`, `P2452`, `P2453`, `P2458`, `SPN 3719`, `SPN 3251` | Medium – High | Parked regen preconditions, ash cleaning vs. regen, differential pressure hoses/couplers, oil dilution |
| **AdBlue / SCR Aftertreatment** | `SPN 3216`, AdBlue warning lamp | High | ISO-22241 fluid level/quality, dosing nozzle crystal buildup, NOx sensor harness & supply fuse |
| **Fuel System** | `SPN 97`, `P0087` | High | Primary fuel-water separator draining, clogged filters, air bleeding, rail pressure & IMV couplers |
| **Engine Protection** | `SPN 100`, `SPN 110`, `SPN 1569` | High – Stop Engine | Immediate shutdown for low oil pressure / overheating, companion root-DTC lookup for torque derates |
| **Electrical / ECU** | `VSS_CLUSTER`, `ECU_CONNECT`, scanner dropouts | Low – Medium | Gearbox VSS couplers, cluster fuse, OBD pin 16 power, Bosch MD1CS018 / Delphi 7.1AP / i-Gen6 matching |

### Built-in guardrails & field UX

- **Safe rejection paths:** Flags unrecognized fault codes (`unknown_code`), refuses illegal DPF/SCR/EGR bypass requests (`refuse_tamper`), and filters non-vehicle prompts (`unsupported`).
- **Focused browser UI:** Optional truck model autocomplete (`Bada Dost`, `Dost`, `Partner`, `Boss`, `Ecomet`, `i-Gen6`), **6 one-click symptom shortcuts**, and a live local-model status indicator.
- **Shareable reports & local history:** Copy a plain-text summary or download a `.txt` report to hand off to a senior technician, with up to **10 recent checks** saved automatically in browser `localStorage`.
- **Zero-dependency stack:** Both the browser server (`web_app.py`) and interactive CLI (`demo.py`) rely solely on the Python 3.10+ standard library.

---

## How it works

Instead of asking a small language model to generate free-form mechanical advice from memory, LeyDiag splits the job cleanly: the fine-tuned model outputs a **strict, compact JSON triage object**, and the Python backend validates every field before mapping the predicted `action` ID to a **deterministic field checklist**.

```mermaid
flowchart LR
    U["Browser UI (:8000)\nor Terminal CLI"] --> A["web_app.py / demo.py\n(Python stdlib)"]
    A -->|"POST /v1/chat/completions\n127.0.0.1:8081"| M["llama-server\nLeyDiag-BS6 Q4_K_M (CPU)"]
    M -->|"Compact JSON\n(status, system, severity, action)"| A
    A -->|"Schema validation +\naction lookup"| C["13 Predefined BS6\nDiagnostic Checklists"]
    C --> R["Technician Report\n(Copy · Download · Local History)"]
```

---

## Quick start

> [!NOTE]
> **Requirements:** **Python 3.10+** and a CPU build of **llama.cpp**. The setup script targets Ubuntu on WSL 2 or Linux with x86-64 or ARM64. The prebuilt ARM64 package targets Ubuntu 24.04. For native Windows or macOS, download the corresponding CPU package. [llama.cpp b12977 releases](https://github.com/ggml-org/llama.cpp/releases/tag/b12977)

### 1. Prepare the model and runtime

Open a terminal in the project folder *(in WSL, `E:\frontend\Nion` is mounted at `/mnt/e/frontend/Nion`)*.

Run the [setup script](setup-local.sh) while connected to the internet:

```bash
bash setup-local.sh
```

It downloads the 379 MiB GGUF model and the matching llama.cpp CPU package, checks their SHA-256 hashes, and reuses verified local files. On Ubuntu it uses `apt-get` for any missing system tools, which may prompt for your `sudo` password. The app uses the Python standard library, so there are no pip dependencies. [Model download](https://huggingface.co/SGIHACK/LeyDiag-BS6/resolve/main/LeyDiag-BS6-Q4_K_M.gguf)

### 2. Start the local model server

Run this from the project folder and keep the terminal open:

```bash
./llama-b12977/llama-server \
  -m LeyDiag-BS6-Q4_K_M.gguf \
  --host 127.0.0.1 --port 8081 -c 2048 -ngl 0
```

### 3. Launch LeyDiag

In a second terminal from the same folder, start the web app:

```bash
python3 web_app.py
```

Open **[http://localhost:8000](http://localhost:8000)**, wait for **Local model ready** in the top-right status badge, enter a fault code or symptom, and select **Check fault**.

Prefer the terminal? Run the interactive CLI while `llama-server` is running:

```bash
python3 demo.py
```

<details>
<summary><strong>Verify 100% offline operation &amp; troubleshooting</strong></summary>

<br>

1. Once the files above are downloaded, disconnect Wi-Fi / Ethernet, reload `http://localhost:8000`, and run a fault check.
2. The browser talks only to `web_app.py` on `127.0.0.1:8000`, which calls `llama-server` on `127.0.0.1:8081`, and all HTML/CSS/JS/image assets are served locally.
3. If the UI shows **Local model offline**, check the first terminal or verify the health endpoint directly:

```bash
curl http://127.0.0.1:8081/health
# Expected output: {"status":"ok"}
```

</details>

---

## Evaluation

All three model variants were benchmarked on the same **100 held-out synthetic prompts**. Moving from the base model to the quantized CPU build increased valid JSON formatting from `74%` to `100%` and strict exact match from `0%` to `79%`, while retaining almost all accuracy of the unquantized LoRA model.

| Model Variant | Valid JSON | Correct Status | Field Accuracy | Exact Match | Safe Rejection Exact |
| :--- | ---: | ---: | ---: | ---: | ---: |
| Base `Qwen2.5-0.5B-Instruct` | 74% | 70% | 31.2% | 0% | 0.0% |
| LoRA Fine-Tuned (FP16) | 100% | 98% | 89.7% | 81% | 83.3% |
| **`Q4_K_M` GGUF on CPU** | **100%** | **98%** | **89.3%** | **79%** | **83.3%** |
| *Gain vs. Base (`Q4_K_M`)* | *+26 pts* | *+28 pts* | *+58.1 pts* | *+79 pts* | *+83.3 pts* |

> [!TIP]
> **How exact match is scored:** Every expected JSON key and value (including the `action` code when applicable) must match verbatim with no extra fields. **Safe rejection exact** measures `unknown_code`, `unsupported`, and `refuse_tamper` prompts.

- **Benchmark environment:** GGUF evaluation ran on an x86-64 Linux CPU (2 threads); the browser demo was verified on an Intel Core i7-8750H running Ubuntu 22.04 on WSL 2.
- **Full artifacts:** [Per-example GGUF predictions (`eval_gguf.json`)](https://huggingface.co/SGIHACK/LeyDiag-BS6/blob/main/eval_gguf.json) · [Benchmark hardware (`inference_hardware.json`)](https://huggingface.co/SGIHACK/LeyDiag-BS6/blob/main/inference_hardware.json)

---

## Model and training

LeyDiag starts from [**Qwen/Qwen2.5-0.5B-Instruct**](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct), fine-tuned with **LoRA** using response-only loss masking for structured JSON diagnostic triage, merged back into base weights, and quantized to **`Q4_K_M` GGUF** via `llama.cpp`.

Explore all released weights, adapters, and metadata on [**Hugging Face (`SGIHACK/LeyDiag-BS6`)**](https://huggingface.co/SGIHACK/LeyDiag-BS6/tree/main).

<details>
<summary><strong>Training recipe, dataset splits, and license notices</strong></summary>

<br>

| Component | Details |
| :--- | :--- |
| **Base checkpoint** | `Qwen/Qwen2.5-0.5B-Instruct` pinned to commit `7ae557604adf67be50417f59c2c2f167def9a775` |
| **Fine-tuning setup** | 300 LoRA steps on a Colab Tesla T4 · response-only loss · `r=16`, `alpha=32`, `dropout=0.05`, `lr=2e-4` (cosine), seed `42` |
| **Dataset splits** | **888** train · **80** validation · **100** held-out test (synthetic Ashok Leyland BS6 cases) + **48** filtered short unrelated UltraChat prompts labeled `unsupported` |
| **Data filtering** | Removed duplicates, vehicle-related UltraChat prompts, and prompts with email-like markers, URLs, or long numbers |
| **Licenses** | **Apache-2.0** (Qwen2.5 base weights) · **CC0-1.0** (original synthetic BS6 examples) · **MIT** (UltraChat subset) |

**References:** [Colab training notebook](LeyDiag_BS6_Colab%20.ipynb) · [Data provenance (`data_provenance.json`)](https://huggingface.co/SGIHACK/LeyDiag-BS6/blob/main/data_provenance.json) · [License notices (`DATA_LICENSES.md`)](https://huggingface.co/SGIHACK/LeyDiag-BS6/blob/main/DATA_LICENSES.md)

</details>

---

## Project structure

| Path | Description |
| :--- | :--- |
| [`web_app.py`](web_app.py) | Zero-dependency local HTTP server (`127.0.0.1:8000`) & `/api/diagnose` / `/api/status` endpoints |
| [`web/`](web/) | Responsive browser UI (`index.html`, `styles.css`, `app.js`, and `workshop-truck.jpg`) |
| [`demo.py`](demo.py) | Interactive terminal CLI, `llama-server` client, and the 13 deterministic BS6 checklists |
| [`system_prompt.txt`](system_prompt.txt) | Compact system prompt enforcing the JSON triage schema and safety refusal rules |
| [`LeyDiag_BS6_Colab .ipynb`](LeyDiag_BS6_Colab%20.ipynb) | End-to-end synthetic dataset generator, LoRA fine-tuning, GGUF export, and evaluation notebook |
| [`LeyDiag-BS6-Q4_K_M.gguf`](https://huggingface.co/SGIHACK/LeyDiag-BS6/blob/main/LeyDiag-BS6-Q4_K_M.gguf) | Published `Q4_K_M` quantized model weights hosted on Hugging Face (**379.38 MiB**) |

---

> [!CAUTION]
> **Intended use & safety disclaimer:** LeyDiag BS6 is an independent prototype for preliminary breakdown triage (no affiliation with Ashok Leyland is implied). It relies solely on user-entered symptoms/codes with no live vehicle telemetry, and its benchmarks are measured on synthetic test cases rather than live fleet data. Always have a qualified technician verify the fault, approve any repair, and confirm whether a vehicle is safe to drive.
