from reportlab.pdfgen import canvas

def create_sample_pdf():
    c = canvas.Canvas("/home/jules/verification/sample.pdf")
    c.drawString(100, 750, "Hello, this is a sample PDF.")
    c.drawString(100, 700, "Page 1")
    c.showPage()
    c.drawString(100, 750, "This is page 2.")
    c.showPage()
    c.save()

if __name__ == "__main__":
    create_sample_pdf()
