import os
from tempfile import NamedTemporaryFile
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from pypdf import PdfReader, PdfWriter

def number_to_words(number):
    """
    Simple utility to convert numbers to words for Net Salary presentation.
    Supports basic numeric ranges for typical salaries.
    """
    try:
        n = int(number)
        if n == 0:
            return "Zero"
        
        units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", 
                 "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", 
                 "Seventeen", "Eighteen", "Nineteen"]
        tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]
        thousands = ["", "Thousand", "Million", "Billion"]
        
        def helper(num):
            if num < 20:
                return units[num]
            elif num < 100:
                return tens[num // 10] + (" " + units[num % 10] if num % 10 != 0 else "")
            elif num < 1000:
                return units[num // 100] + " Hundred" + (" and " + helper(num % 100) if num % 100 != 0 else "")
            return ""

        res = []
        i = 0
        while n > 0:
            if n % 1000 != 0:
                res.append(helper(n % 1000) + (" " + thousands[i] if thousands[i] != "" else ""))
            n //= 1000
            i += 1
        return ", ".join(reversed(res)).strip() + " Only"
    except Exception:
        return "Amount in Words"

def generate_payroll_pdf(payroll_data: dict, output_path: str, password: str = None) -> str:
    """
    Generates a professional, beautifully-styled Salary Slip PDF for an employee.
    
    payroll_data keys:
        - employee_id
        - name
        - email
        - designation
        - base_salary
        - hra
        - allowances
        - deductions
        - net_salary
        - month_year
    
    If password is provided, encrypts the PDF using pypdf.
    """
    # 1. Create temporary unencrypted PDF
    temp_pdf = NamedTemporaryFile(delete=False, suffix='.pdf')
    temp_pdf_name = temp_pdf.name
    temp_pdf.close()
    
    try:
        # Document Setup
        doc = SimpleDocTemplate(
            temp_pdf_name, 
            pagesize=letter,
            rightMargin=36, leftMargin=36,
            topMargin=36, bottomMargin=36
        )
        
        styles = getSampleStyleSheet()
        
        # Color Palette - Professional Slate & Accent Blue
        PRIMARY_COLOR = colors.HexColor('#0F172A')   # Deep Slate
        SECONDARY_COLOR = colors.HexColor('#1E293B') # Dark Gray
        ACCENT_COLOR = colors.HexColor('#0284C7')    # Sky Blue
        LIGHT_BG = colors.HexColor('#F8FAFC')        # Light grey-blue
        LINE_COLOR = colors.HexColor('#E2E8F0')      # Border line grey
        
        # Custom Typography Styles
        title_style = ParagraphStyle(
            'DocTitle',
            parent=styles['Heading1'],
            fontName='Helvetica-Bold',
            fontSize=22,
            textColor=PRIMARY_COLOR,
            spaceAfter=6
        )
        
        subtitle_style = ParagraphStyle(
            'DocSubTitle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=10,
            textColor=ACCENT_COLOR,
            spaceAfter=15
        )
        
        section_heading = ParagraphStyle(
            'SectionHeading',
            parent=styles['Heading2'],
            fontName='Helvetica-Bold',
            fontSize=12,
            textColor=PRIMARY_COLOR,
            spaceAfter=8,
            spaceBefore=12
        )
        
        body_bold = ParagraphStyle(
            'BodyBold',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=9,
            textColor=SECONDARY_COLOR
        )
        
        body_normal = ParagraphStyle(
            'BodyNormal',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            textColor=SECONDARY_COLOR
        )
        
        right_bold = ParagraphStyle(
            'RightBold',
            parent=body_bold,
            alignment=2 # Right align
        )
        
        right_normal = ParagraphStyle(
            'RightNormal',
            parent=body_normal,
            alignment=2 # Right align
        )
        
        story = []
        
        # Header - Company Identity
        story.append(Paragraph("SALARY STATEMENT / PAYSLIP", title_style))
        story.append(Paragraph(f"PAYMENT PERIOD: {payroll_data['month_year'].upper()}", subtitle_style))
        
        # Divider Line
        divider = Table([['']], colWidths=[540])
        divider.setStyle(TableStyle([
            ('LINEBELOW', (0,0), (-1,-1), 2, ACCENT_COLOR),
            ('BOTTOMPADDING', (0,0), (-1,-1), 0),
            ('TOPPADDING', (0,0), (-1,-1), 0),
        ]))
        story.append(divider)
        story.append(Spacer(1, 15))
        
        # Employee Information Block (Two Columns)
        emp_details_data = [
            [
                Paragraph("<b>Employee ID:</b>", body_normal), 
                Paragraph(payroll_data['employee_id'], body_bold),
                Paragraph("<b>Designation:</b>", body_normal), 
                Paragraph(payroll_data['designation'], body_bold)
            ],
            [
                Paragraph("<b>Employee Name:</b>", body_normal), 
                Paragraph(payroll_data['name'], body_bold),
                Paragraph("<b>Statement Month:</b>", body_normal), 
                Paragraph(payroll_data['month_year'], body_bold)
            ],
            [
                Paragraph("<b>Email Address:</b>", body_normal), 
                Paragraph(payroll_data['email'], body_bold),
                Paragraph("<b>Payment Status:</b>", body_normal), 
                Paragraph("<font color='#10B981'><b>PAID</b></font>", body_bold)
            ]
        ]
        
        emp_table = Table(emp_details_data, colWidths=[110, 160, 110, 160])
        emp_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,-1), LIGHT_BG),
            ('PADDING', (0,0), (-1,-1), 8),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('LINEBELOW', (0,0), (-1,-1), 0.5, LINE_COLOR),
            ('LINEABOVE', (0,0), (-1,-1), 0.5, LINE_COLOR),
            ('LINEBEFORE', (0,0), (-1,-1), 0.5, LINE_COLOR),
            ('LINEAFTER', (0,0), (-1,-1), 0.5, LINE_COLOR),
        ]))
        story.append(emp_table)
        story.append(Spacer(1, 20))
        
        # Earnings vs Deductions Table
        story.append(Paragraph("SALARY DETAILS BREAKDOWN", section_heading))
        
        breakdown_headers = [
            Paragraph("<b>EARNINGS</b>", body_bold),
            Paragraph("<b>AMOUNT (INR)</b>", right_bold),
            Paragraph("<b>DEDUCTIONS</b>", body_bold),
            Paragraph("<b>AMOUNT (INR)</b>", right_bold)
        ]
        
        breakdown_rows = [
            breakdown_headers,
            [
                Paragraph("Basic Salary", body_normal),
                Paragraph(f"{float(payroll_data['base_salary']):,.2f}", right_normal),
                Paragraph("Professional Tax & Deductions", body_normal),
                Paragraph(f"{float(payroll_data['deductions']):,.2f}", right_normal)
            ],
            [
                Paragraph("House Rent Allowance (HRA)", body_normal),
                Paragraph(f"{float(payroll_data['hra']):,.2f}", right_normal),
                Paragraph("-", body_normal),
                Paragraph("0.00", right_normal)
            ],
            [
                Paragraph("Special & Medical Allowances", body_normal),
                Paragraph(f"{float(payroll_data['allowances']):,.2f}", right_normal),
                Paragraph("-", body_normal),
                Paragraph("0.00", right_normal)
            ],
            # Total summary row
            [
                Paragraph("<b>Total Earnings (A)</b>", body_bold),
                Paragraph(f"<b>{float(payroll_data['base_salary'])+float(payroll_data['hra'])+float(payroll_data['allowances']):,.2f}</b>", right_bold),
                Paragraph("<b>Total Deductions (B)</b>", body_bold),
                Paragraph(f"<b>{float(payroll_data['deductions']):,.2f}</b>", right_bold)
            ]
        ]
        
        breakdown_table = Table(breakdown_rows, colWidths=[170, 100, 170, 100])
        breakdown_table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (1,0), SECONDARY_COLOR),
            ('BACKGROUND', (2,0), (3,0), SECONDARY_COLOR),
            ('TEXTCOLOR', (0,0), (1,0), colors.white),
            ('TEXTCOLOR', (2,0), (3,0), colors.white),
            ('PADDING', (0,0), (-1,-1), 8),
            ('GRID', (0,0), (-1,-1), 0.5, LINE_COLOR),
            ('LINEBELOW', (0,-1), (-1,-1), 1.5, PRIMARY_COLOR),
            # Set white headings
            ('BACKGROUND', (0,0), (-1,0), PRIMARY_COLOR),
        ]))
        story.append(breakdown_table)
        story.append(Spacer(1, 15))
        
        # Net Salary Display Callout
        net_val = float(payroll_data['net_salary'])
        words = number_to_words(net_val)
        
        net_rows = [
            [
                Paragraph("<b>NET TAKE-HOME SALARY (A - B)</b>", ParagraphStyle('NetLabel', parent=body_bold, fontSize=11, textColor=colors.white)),
                Paragraph(f"<b>INR {net_val:,.2f}</b>", ParagraphStyle('NetVal', parent=right_bold, fontSize=12, textColor=colors.white))
            ],
            [
                Paragraph(f"<i>Amount in Words: {words}</i>", ParagraphStyle('NetWords', parent=body_normal, fontSize=8, textColor=colors.white)),
                ""
            ]
        ]
        
        net_table = Table(net_rows, colWidths=[380, 160])
        net_table.setStyle(TableStyle([
            ('SPAN', (0, 1), (1, 1)), # Span words across both columns
            ('BACKGROUND', (0,0), (-1,-1), PRIMARY_COLOR),
            ('PADDING', (0,0), (-1,-1), 10),
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('ALIGN', (1,0), (1,0), 'RIGHT'),
        ]))
        story.append(net_table)
        story.append(Spacer(1, 40))
        
        # Signature block
        sig_data = [
            [
                Paragraph("_______________________________<br/><b>Authorized Representative</b><br/>HR & Payroll Department", body_normal),
                Paragraph("_______________________________<br/><b>Employee Signature</b><br/>Acknowledge & Confirm Receipt", body_normal)
            ]
        ]
        sig_table = Table(sig_data, colWidths=[270, 270])
        sig_table.setStyle(TableStyle([
            ('ALIGN', (0,0), (0,0), 'LEFT'),
            ('ALIGN', (1,0), (1,0), 'RIGHT'),
            ('VALIGN', (0,0), (-1,-1), 'TOP'),
            ('PADDING', (0,0), (-1,-1), 10),
        ]))
        story.append(sig_table)
        
        # Build Document
        doc.build(story)
        
        # 2. Encrypt the generated PDF if password is provided
        if password:
            reader = PdfReader(temp_pdf_name)
            writer = PdfWriter()
            
            for page in reader.pages:
                writer.add_page(page)
                
            writer.encrypt(password)
            
            # Save encrypted file to final destination
            with open(output_path, 'wb') as f:
                writer.write(f)
        else:
            # Simply copy the unencrypted file
            import shutil
            shutil.copy(temp_pdf_name, output_path)
            
        return output_path
        
    finally:
        # Clean up temporary file
        if os.path.exists(temp_pdf_name):
            try:
                os.remove(temp_pdf_name)
            except Exception:
                pass
