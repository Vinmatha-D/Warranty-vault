import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from report_builder.helpers import (
    add_body_p, style_heading_chapter, add_leader_line
)

def add_title_page(doc):
    logo_path = 'report_assets/page0_img0_X4.jpg'
    if os.path.exists(logo_path):
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_logo.paragraph_format.space_before = Pt(36)
        p_logo.paragraph_format.space_after = Pt(4)
        run_logo = p_logo.add_run()
        run_logo.add_picture(logo_path, width=Inches(3.2))

    p_sp1 = doc.add_paragraph()
    p_sp1.paragraph_format.space_before = Pt(36)
    p_sp1.paragraph_format.space_after = Pt(0)

    # Title
    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.line_spacing = 1.3
    p_title.paragraph_format.space_after = Pt(36)
    r_title = p_title.add_run("SMART DIGITAL WARRANTY AND\nPRODUCT LIFECYCLE MANAGEMENT\nSYSTEM")
    r_title.bold = True
    r_title.font.name = 'Times New Roman'
    r_title.font.size = Pt(16)

    # By
    p_by = doc.add_paragraph()
    p_by.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_by.paragraph_format.space_after = Pt(12)
    r_by = p_by.add_run("by")
    r_by.font.name = 'Times New Roman'
    r_by.font.size = Pt(12)

    p_name = doc.add_paragraph()
    p_name.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_name.paragraph_format.line_spacing = 1.2
    p_name.paragraph_format.space_after = Pt(36)
    r_name = p_name.add_run("Vinmatha D\n")
    r_name.bold = True
    r_name.font.name = 'Times New Roman'
    r_name.font.size = Pt(13)
    r_reg = p_name.add_run("2547029")
    r_reg.bold = True
    r_reg.font.name = 'Times New Roman'
    r_reg.font.size = Pt(12)

    # Guide
    p_guide = doc.add_paragraph()
    p_guide.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_guide.paragraph_format.line_spacing = 1.2
    p_guide.paragraph_format.space_after = Pt(36)
    r_g1 = p_guide.add_run("Under the guidance of\n\n")
    r_g1.font.name = 'Times New Roman'
    r_g1.font.size = Pt(12)
    r_g2 = p_guide.add_run("Dr. Sandeep J")
    r_g2.bold = True
    r_g2.font.name = 'Times New Roman'
    r_g2.font.size = Pt(13)

    # Submission statement
    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_sub.paragraph_format.line_spacing = 1.2
    p_sub.paragraph_format.space_after = Pt(36)
    sub_text = (
        '“SMART DIGITAL WARRANTY AND PRODUCT LIFECYCLE MANAGEMENT SYSTEM” '
        'project report submitted in partial fulfilment of the requirements of 3rd semester '
        'M.Sc (Computer Science and Applications), CHRIST (Deemed to be University)'
    )
    r_sub = p_sub.add_run(sub_text)
    r_sub.font.name = 'Times New Roman'
    r_sub.font.size = Pt(11)

    # Date
    p_dt = doc.add_paragraph()
    p_dt.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_dt.paragraph_format.space_after = Pt(0)
    r_dt = p_dt.add_run("October - 2026")
    r_dt.bold = True
    r_dt.font.name = 'Times New Roman'
    r_dt.font.size = Pt(12)

    doc.add_page_break()

def add_certificate_page(doc):
    logo_path = 'report_assets/page0_img0_X4.jpg'
    if os.path.exists(logo_path):
        p_logo = doc.add_paragraph()
        p_logo.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_logo.paragraph_format.space_before = Pt(24)
        p_logo.paragraph_format.space_after = Pt(12)
        run_logo = p_logo.add_run()
        run_logo.add_picture(logo_path, width=Inches(3.0))

    p_cert = doc.add_paragraph()
    p_cert.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cert.paragraph_format.space_before = Pt(28)
    p_cert.paragraph_format.space_after = Pt(28)
    r_cert = p_cert.add_run("CERTIFICATE")
    r_cert.bold = True
    r_cert.underline = True
    r_cert.font.name = 'Times New Roman'
    r_cert.font.size = Pt(14)

    p_body = doc.add_paragraph()
    p_body.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_body.paragraph_format.line_spacing = 1.5
    p_body.paragraph_format.space_after = Pt(60)
    cert_text = (
        'This is to certify that the report title SMART DIGITAL WARRANTY AND PRODUCT '
        'LIFECYCLE MANAGEMENT SYSTEM is a bona fide record of work done by Vinmatha D '
        '(2547029) of CHRIST (Deemed to be University), Bengaluru, in partial fulfilment of '
        'the requirements of 3rd Semester M.Sc (Computer Science and Applications) during the year 2026.'
    )
    r_b = p_body.add_run(cert_text)
    r_b.font.name = 'Times New Roman'
    r_b.font.size = Pt(12)

    # Signatures table
    tbl_sig = doc.add_table(rows=1, cols=2)
    tbl_sig.autofit = False
    tbl_sig.columns[0].width = Inches(2.8)
    tbl_sig.columns[1].width = Inches(2.97)
    
    c0 = tbl_sig.cell(0, 0)
    c1 = tbl_sig.cell(0, 1)
    c0.width = Inches(2.8)
    c1.width = Inches(2.97)
    
    p0 = c0.paragraphs[0]
    p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r0 = p0.add_run("Head of the Department")
    r0.bold = True
    r0.font.name = 'Times New Roman'
    r0.font.size = Pt(12)

    p1 = c1.paragraphs[0]
    p1.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r1 = p1.add_run("Project Guide")
    r1.bold = True
    r1.font.name = 'Times New Roman'
    r1.font.size = Pt(12)

    p_sp = doc.add_paragraph()
    p_sp.paragraph_format.space_before = Pt(40)

    # Valued-by table
    tbl_val = doc.add_table(rows=4, cols=2)
    tbl_val.autofit = False
    tbl_val.columns[0].width = Inches(1.7)
    tbl_val.columns[1].width = Inches(4.07)
    
    val_labels = [
        ("Valued by:", "Name : Vinmatha D"),
        ("1. __________________________", "Register Number : 2547029"),
        ("", "Examination Centre : CHRIST (Deemed to be University), Bengaluru"),
        ("2. __________________________", "Date of Exam : 17th October, 2026")
    ]
    for r_i, (left_t, right_t) in enumerate(val_labels):
        cell_l = tbl_val.cell(r_i, 0)
        cell_r = tbl_val.cell(r_i, 1)
        cell_l.width = Inches(1.7)
        cell_r.width = Inches(4.07)

        cl = cell_l.paragraphs[0]
        cl.alignment = WD_ALIGN_PARAGRAPH.LEFT
        rl = cl.add_run(left_t)
        rl.font.name = 'Times New Roman'
        rl.font.size = Pt(11)
        if r_i == 0:
            rl.bold = True

        cr = cell_r.paragraphs[0]
        cr.alignment = WD_ALIGN_PARAGRAPH.LEFT
        rr = cr.add_run(right_t)
        rr.font.name = 'Times New Roman'
        rr.font.size = Pt(10.5)

    doc.add_page_break()

def add_acknowledgement_page(doc):
    style_heading_chapter(doc, "ACKNOWLEDGEMENT")

    add_body_p(
        doc,
        "Acknowledging the foundational principles of existence provides a meaningful perspective on our endeavors. "
        "I am deeply grateful to the Almighty for the gift of life and the boundless opportunities to contribute "
        "positively to the world."
    )

    add_body_p(
        doc,
        "I express my heartfelt gratitude to the Vice Chancellor, Dr. Fr. Joseph C C; Director, Dr. Fr. Jossy P "
        "George; Associate Dean, Dr. Deepthi Das; and Dr. Rupali Sunil Wagh (HOD, Department of Computer "
        "Science), CHRIST (Deemed to be University), for providing me with an opportunity to carry out this study."
    )

    add_body_p(
        doc,
        "And deep regards to Dr. Sandeep J, Project Guide and Course Coordinator, Dept. of Computer Science, "
        "CHRIST (Deemed to be University), for his exemplary guidance, monitoring, and constant encouragement, "
        "support, and helping me in the process of completion of my project through his constant encouragement and suggestions."
    )

    add_body_p(
        doc,
        "My sincere and humble thanks to all my faculty members, my beloved parents, my dear friends, and "
        "everyone who has been a never-ending source of knowledge, inspiration, and support to me."
    )

    p_sig = doc.add_paragraph()
    p_sig.paragraph_format.space_before = Pt(36)
    p_sig.paragraph_format.line_spacing = 1.3
    r_s = p_sig.add_run("Name: Vinmatha D\nRegister Number – 2547029\nDepartment of Computer Science\nCHRIST (Deemed to be University)")
    r_s.font.name = 'Times New Roman'
    r_s.font.size = Pt(12)

    doc.add_page_break()

def add_abstract_page(doc):
    style_heading_chapter(doc, "ABSTRACT")

    add_body_p(
        doc,
        "Warranty information is commonly distributed across invoices, warranty cards, emails, retailer records, "
        "and manufacturer systems, making it difficult for customers and organisations to maintain, access, and verify "
        "warranty information throughout a product’s lifecycle. The Smart Digital Warranty and Product Lifecycle "
        "Management System addresses this problem through a centralised web-based warranty management platform for "
        "product registration, warranty management, customer access, verification, and warranty transfer."
    )

    add_body_p(
        doc,
        "The system integrates a React-based frontend with Node.js and Express backend services, MongoDB application "
        "storage, MetaMask wallet interaction, and a Solidity smart contract (WarrantyManager.sol) deployed on the "
        "Ethereum Sepolia test network. The blockchain component provides verifiable transaction records for supported "
        "warranty operations, while the application layer provides convenient interfaces for manufacturers and customers. "
        "Manufacturers can register products and manage warranty records, while customers can retrieve warranties associated "
        "with their registered email address and perform supported warranty operations."
    )

    add_body_p(
        doc,
        "To guarantee high-throughput verification without leaking customer Personally Identifiable Information (PII), "
        "the architecture calculates deterministic SHA-256 canonical identity digests over standardized hardware attributes "
        "and hashes customer contact information via Keccak-256 on-chain. Field technicians and consumers can verify device "
        "authenticity and active coverage instantly via Product ID searches or dynamic QR SmartLabel camera scanning without "
        "incurring cryptocurrency gas costs. The system also supports secondary-market warranty transfers and transaction "
        "verification through public blockchain explorers (Etherscan). The project demonstrates the practical, scalable "
        "integration of enterprise web technologies and blockchain for digital warranty lifecycle management."
    )

    doc.add_page_break()

def add_table_of_contents_page(doc, toc_data):
    style_heading_chapter(doc, "TABLE OF CONTENTS")

    p_h = doc.add_paragraph()
    p_h.paragraph_format.space_before = Pt(4)
    p_h.paragraph_format.space_after = Pt(8)
    p_h.paragraph_format.tab_stops.add_tab_stop(Inches(5.77), docx.enum.text.WD_TAB_ALIGNMENT.RIGHT)
    r1 = p_h.add_run("Contents")
    r1.bold = True
    r1.font.name = 'Times New Roman'
    r1.font.size = Pt(11)
    r2 = p_h.add_run("\tPage No.")
    r2.bold = True
    r2.font.name = 'Times New Roman'
    r2.font.size = Pt(11)

    for item in toc_data:
        title, page_no, level, is_bold = item
        add_leader_line(doc, title, page_no, is_bold=is_bold, level=level)

    doc.add_page_break()

def add_list_of_tables_page(doc, tables_data):
    style_heading_chapter(doc, "LIST OF TABLES")

    p_h = doc.add_paragraph()
    p_h.paragraph_format.space_before = Pt(4)
    p_h.paragraph_format.space_after = Pt(8)
    p_h.paragraph_format.tab_stops.add_tab_stop(Inches(5.77), docx.enum.text.WD_TAB_ALIGNMENT.RIGHT)
    r1 = p_h.add_run("Table No.    Title")
    r1.bold = True
    r1.font.name = 'Times New Roman'
    r1.font.size = Pt(11)
    r2 = p_h.add_run("\tPage No.")
    r2.bold = True
    r2.font.name = 'Times New Roman'
    r2.font.size = Pt(11)

    for t_no, title, pg in tables_data:
        add_leader_line(doc, f"Table {t_no}    {title}", pg, is_bold=False)

    doc.add_page_break()

def add_list_of_figures_page(doc, figures_data):
    style_heading_chapter(doc, "LIST OF FIGURES")

    p_h = doc.add_paragraph()
    p_h.paragraph_format.space_before = Pt(4)
    p_h.paragraph_format.space_after = Pt(8)
    p_h.paragraph_format.tab_stops.add_tab_stop(Inches(5.77), docx.enum.text.WD_TAB_ALIGNMENT.RIGHT)
    r1 = p_h.add_run("Figure No.   Figure Name")
    r1.bold = True
    r1.font.name = 'Times New Roman'
    r1.font.size = Pt(11)
    r2 = p_h.add_run("\tPage No.")
    r2.bold = True
    r2.font.name = 'Times New Roman'
    r2.font.size = Pt(11)

    for f_no, title, pg in figures_data:
        add_leader_line(doc, f"Figure {f_no}   {title}", pg, is_bold=False)

    doc.add_page_break()

def add_list_of_abbrev_page(doc):
    style_heading_chapter(doc, "LIST OF ABBREVIATIONS")

    abbrevs = [
        ("JWT", "JSON Web Token", "PII", "Personally Identifiable Information"),
        ("ABI", "Application Binary Interface", "CRUD", "Create, Read, Update, Delete"),
        ("DApp", "Decentralized Application", "EVM", "Ethereum Virtual Machine"),
        ("ETH", "Ether (Native Cryptocurrency)", "JSON", "JavaScript Object Notation"),
        ("RPC", "Remote Procedure Call", "SHA-256", "Secure Hash Algorithm 256-bit"),
        ("TX", "Blockchain Transaction", "PoS", "Proof of Stake Consensus"),
        ("ERC", "Ethereum Request for Comments", "Sepolia", "Ethereum Sepolia Test Network"),
        ("SIWE", "Sign-In with Ethereum", "RBAC", "Role-Based Access Control"),
        ("CORS", "Cross-Origin Resource Sharing", "REST", "Representational State Transfer")
    ]

    tbl_a = doc.add_table(rows=len(abbrevs), cols=4)
    tbl_a.autofit = True
    for r_idx, (a1, d1, a2, d2) in enumerate(abbrevs):
        r_cells = tbl_a.rows[r_idx].cells
        for c_i, text in enumerate([a1, d1, a2, d2]):
            p = r_cells[c_i].paragraphs[0]
            p.paragraph_format.line_spacing = 1.25
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            r = p.add_run(text)
            r.font.name = 'Times New Roman'
            r.font.size = Pt(10)
            if c_i in [0, 2]:
                r.bold = True

    doc.add_page_break()
