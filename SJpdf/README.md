# SJpdf

Tools for FIS ski jumping PDFs:

- `raceid_crawler` – reads the FIS calendar into the sheet `Event_ID` of `SJ-Listen.xlsm` (or the table `calendar` of the SIE database once it keeps the lists: work without Excel)
- `pdf_download` – downloads all PDFs for a Codex into `pdf`
- `pdf_to_xlsx` – extracts result PDFs into `latest event.xlsx`
- `pdf_archive` – downloads all FIS PDFs of several seasons, one folder per event, into `C:\downloaded_FIS_pdf`, and writes the pdf2xlsx workbook into each event folder; lists jumpers missing in the sheet `FIS_Code` of `SJ-Listen.xlsm`, with a substitute code from 900000 for jumpers without FIS code (`Fehlende FIS_Code Archiv.xlsx`) and copies all Ranglisten into one sheet (`FIS-Ranglisten 2016-27.xlsx`)
- `season_check` – lists jumpers and hills of a whole FIS season that are missing in `SJ-Listen.xlsm` (`Fehlende_FIS_Code.xlsx`)

## Data folder

PDFs and Excel files are not stored in Git. All three tools use the same data
folder, found by `sj_paths.py` in this order:

1. Environment variable `SJPDF_DATA_DIR`, if set
2. `C:\CLOUD-DANIEL\SJA\SJpdf\data` (Desktop)
3. `%USERPROFILE%\CLOUD-DANIEL\SJA\SJpdf\data` (Laptop)
4. `data` inside this checkout

Show which folder is used:

```powershell
py sj_paths.py
```

## Setup

The `.bat` files use the Python launcher `py` if available, otherwise `python`.

```powershell
py -m pip install -r pdf_to_xlsx\requirements.txt -r raceid_crawler\requirements.txt
```

## Shared code

- `sj_paths.py` – data folder lookup (see above)
- `fis_web.py` – FIS page requests (with HTTP 429 retries), HTML parsing,
  calendar parsing and the current season code (a season starting in July
  2026 is `2027`); used by `raceid_crawler` and `pdf_download`

Tests for the shared modules:

```powershell
py -m unittest test_sj_paths test_fis_web
```
