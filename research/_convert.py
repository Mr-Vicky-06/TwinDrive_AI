from markdown_pdf import MarkdownPdf, Section
import os

pdf = MarkdownPdf()

markdown_file = "C:/Users/ASUS/.gemini/antigravity-ide/brain/390e0a50-8fe9-4a6d-a5ca-635476125984/vehicle_dynamics_report.md"
pdf_file = "d:/Digital_Twin_Blog/research/vehicle_dynamics_report.pdf"

if os.path.exists(markdown_file):
    # Add section
    pdf.add_section(Section(open(markdown_file, encoding='utf-8').read()))
    pdf.save(pdf_file)
    print(f"Successfully converted {markdown_file} to {pdf_file}")
else:
    print(f"Error: Could not find {markdown_file}")
