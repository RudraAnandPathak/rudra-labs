"""Generates synthetic bills for tests. All people, numbers and companies are invented."""
import subprocess, sys, os
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from PIL import Image, ImageFilter

OUT = os.path.dirname(os.path.abspath(__file__))

def bill_pdf(path, total_current, payable, title="SAMPLE POWER DISTRIBUTION COMPANY LIMITED"):
    c = canvas.Canvas(path, pagesize=A4)
    w, h = A4
    y = h - 60
    def line(txt, amt=None, bold=False):
        nonlocal y
        c.setFont("Helvetica-Bold" if bold else "Helvetica", 11)
        c.drawString(50, y, txt)
        if amt is not None:
            c.drawRightString(w - 60, y, amt)
        y -= 20
    line(title, bold=True)
    line("ELECTRICITY BILL (synthetic test document)", bold=True)
    y -= 6
    for t in ["Consumer No: 4012345678", "Consumer Name: Test Consumer", "Bill Date: 03/04/2025", "Due Date: 20/04/2025", "Billing Period: 01/03/2025 to 31/03/2025", "Sanctioned Load: 2 kW", "Previous Reading 1000", "Current Reading 1120", "Multiplying Factor 1", "Units Consumed 120"]:
        line(t)
    y -= 8
    line("Energy Charges 0-100 units  100 units x 4.00", "400.00")
    line("Energy Charges 101-120 units  20 units x 6.00", "120.00")
    line("Fixed Charges", "100.00")
    line("Electricity Duty @ 6%", "37.20")
    line("Total Current Charges", total_current, bold=True)
    line("Previous Dues", "50.00")
    line("Total Amount Payable", payable, bold=True)
    c.showPage(); c.save()

bill_pdf(f"{OUT}/electricity-correct.pdf", "657.20", "707.20")
bill_pdf(f"{OUT}/electricity-wrong-total.pdf", "700.00", "750.00")
# Scanned copy: render to an image and wrap it in an image-only PDF (no text layer)
subprocess.run(["pdftoppm", "-r", "110", "-png", "-singlefile", f"{OUT}/electricity-correct.pdf", f"{OUT}/_page"], check=True)
img = Image.open(f"{OUT}/_page.png").convert("RGB")
img.save(f"{OUT}/electricity-scan.pdf", "PDF", resolution=110)
img.rotate(1.2, expand=True, fillcolor="white").filter(ImageFilter.GaussianBlur(0.6)).save(f"{OUT}/electricity-photo.jpg", quality=80)
img.save(f"{OUT}/electricity-photo.png")
os.remove(f"{OUT}/_page.png")
open(f"{OUT}/not-a-pdf.pdf", "w").write("#!/bin/sh\necho this is a script renamed as pdf\n")

months = [("2024-04",95),("2024-05",130),("2024-06",210),("2024-07",260),("2024-08",250),("2024-09",190),("2024-10",120),("2024-11",90),("2024-12",85),("2025-01",92),("2025-02",98),("2025-03",120)]
import calendar
rows = ["utility,period_start,period_end,units,amount"]
for k,u in months:
    y,m = map(int,k.split("-")); d = calendar.monthrange(y,m)[1]
    rows.append(f"electricity,{k}-01,{k}-{d:02d},{u},{round(u*5.4+100,2)}")
open(f"{OUT}/history-12-months.csv","w").write("\n".join(rows)+"\n")
open(f"{OUT}/history-invalid.csv","w").write("utility,period_start,period_end,units,amount\nelectricity,2025-01-01,2025-01-31,abc,100\nelectricity,31/02/2025,2025-02-28,10,50\nelectricity,2025-03-01,2025-03-31,70,400\n")
open(f"{OUT}/history-wrong-columns.csv","w").write("foo,bar\n1,2\n")
print("fixtures ok")
