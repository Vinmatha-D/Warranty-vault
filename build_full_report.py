import os
import sys
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_TAB_ALIGNMENT, WD_ALIGN_PARAGRAPH
import win32com.client
import pymupdf

from report_builder.helpers import (
    set_a4, set_margins, set_section_pgnum, add_page_number_field,
    set_p_bottom_border, set_p_top_border
)
from report_builder.front_matter import (
    add_title_page, add_certificate_page, add_acknowledgement_page,
    add_abstract_page, add_table_of_contents_page, add_list_of_tables_page,
    add_list_of_figures_page, add_list_of_abbrev_page
)
from report_builder.chapter1 import add_chapter_1
from report_builder.chapter2 import add_chapter_2
from report_builder.chapter3 import add_chapter_3
from report_builder.chapter4 import add_chapter_4
from report_builder.chapter5 import add_chapter_5
from report_builder.chapter6 import add_chapter_6, add_references

HEADER_TITLE = "SMART DIGITAL WARRANTY AND PRODUCT LIFECYCLE MANAGEMENT SYSTEM"
FOOTER_TITLE = "Department of Computer Science, CHRIST (Deemed to be University)"

def convert_docx_to_pdf(docx_path, pdf_path):
    abs_docx = os.path.abspath(docx_path)
    abs_pdf = os.path.abspath(pdf_path)
    if os.path.exists(abs_pdf):
        try:
            os.remove(abs_pdf)
        except Exception:
            pass
    word = win32com.client.Dispatch("Word.Application")
    word.Visible = False
    word.DisplayAlerts = 0
    try:
        doc = word.Documents.Open(abs_docx)
        doc.SaveAs(abs_pdf, FileFormat=17) # 17 = wdFormatPDF
        doc.Close(SaveChanges=0)
    finally:
        word.Quit()

def setup_header_footer(section, header_title=HEADER_TITLE):
    header = section.header
    p_h = header.paragraphs[0]
    p_h.paragraph_format.tab_stops.add_tab_stop(Inches(5.77), WD_TAB_ALIGNMENT.RIGHT)
    set_p_bottom_border(p_h, color="94A3B8", sz="6")
    
    r_h1 = p_h.add_run(f"{header_title}\t")
    r_h1.font.name = 'Times New Roman'
    r_h1.font.size = Pt(9.5)
    r_h1.font.color.rgb = RGBColor(71, 85, 105)
    
    r_h2 = p_h.add_run()
    r_h2.font.name = 'Times New Roman'
    r_h2.font.size = Pt(9.5)
    r_h2.font.color.rgb = RGBColor(71, 85, 105)
    add_page_number_field(r_h2)

    footer = section.footer
    p_f = footer.paragraphs[0]
    p_f.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_p_top_border(p_f, color="94A3B8", sz="6")
    
    r_f = p_f.add_run(FOOTER_TITLE)
    r_f.font.name = 'Times New Roman'
    r_f.font.size = Pt(9.5)
    r_f.font.color.rgb = RGBColor(71, 85, 105)

def assemble_document(toc_data, tables_data, figures_data, output_docx):
    doc = docx.Document()

    # SECTION 1: Cover Page & Certificate Page (No headers, no footers)
    sec1 = doc.sections[0]
    set_a4(sec1)
    set_margins(sec1, left=1.5, right=1.0, top=1.0, bottom=1.0)
    add_title_page(doc)
    add_certificate_page(doc)

    # SECTION 2: Preliminary Pages (Roman numerals: iii, iv, v, vi, vii, viii, ix)
    sec2 = doc.add_section()
    set_a4(sec2)
    set_margins(sec2, left=1.5, right=1.0, top=1.0, bottom=1.0)
    sec2.header.is_linked_to_previous = False
    sec2.footer.is_linked_to_previous = False
    set_section_pgnum(sec2, fmt='lowerRoman', start=3)
    setup_header_footer(sec2, header_title=HEADER_TITLE)

    add_acknowledgement_page(doc)
    add_abstract_page(doc)
    add_table_of_contents_page(doc, toc_data)
    add_list_of_tables_page(doc, tables_data)
    add_list_of_figures_page(doc, figures_data)
    add_list_of_abbrev_page(doc)

    # SECTION 3: Main Report Chapters (Arabic numerals: 1, 2, 3...)
    sec3 = doc.add_section()
    set_a4(sec3)
    set_margins(sec3, left=1.5, right=1.0, top=1.0, bottom=1.0)
    sec3.header.is_linked_to_previous = False
    sec3.footer.is_linked_to_previous = False
    set_section_pgnum(sec3, fmt='decimal', start=1)
    setup_header_footer(sec3, header_title=HEADER_TITLE)

    add_chapter_1(doc)
    add_chapter_2(doc)
    add_chapter_3(doc)
    add_chapter_4(doc)
    add_chapter_5(doc)
    add_chapter_6(doc)
    add_references(doc)

    doc.save(output_docx)

def get_base_definitions():
    toc_items = [
        ("CHAPTER 1 - INTRODUCTION", "CHAPTER 1 - INTRODUCTION", 0, True),
        ("1.1 BACKGROUND", "1.1 BACKGROUND", 1, False),
        ("1.2 PROBLEM STATEMENT", "1.2 PROBLEM STATEMENT", 1, False),
        ("1.3 MOTIVATION", "1.3 MOTIVATION", 1, False),
        ("1.4 AIM OF THE PROJECT", "1.4 AIM OF THE PROJECT", 1, False),
        ("1.5 OBJECTIVES", "1.5 OBJECTIVES", 1, False),
        ("1.6 SCOPE OF THE PROJECT", "1.6 SCOPE OF THE PROJECT", 1, False),
        ("1.7 SIGNIFICANCE OF THE PROJECT", "1.7 SIGNIFICANCE OF THE PROJECT", 1, False),
        ("1.8 EXISTING SYSTEM", "1.8 EXISTING SYSTEM", 1, False),
        ("1.9 PROPOSED SYSTEM", "1.9 PROPOSED SYSTEM", 1, False),
        ("1.10 MAJOR FEATURES OF THE PROPOSED SYSTEM", "1.10 MAJOR FEATURES OF THE PROPOSED SYSTEM", 1, False),
        ("1.11 LIMITATIONS", "1.11 LIMITATIONS", 1, False),
        ("1.12 ORGANIZATION OF THE REPORT", "1.12 ORGANIZATION OF THE REPORT", 1, False),
        ("CHAPTER 2 – SYSTEM REQUIREMENTS", "CHAPTER 2", 0, True),
        ("2.1 FUNCTIONAL REQUIREMENTS", "2.1 FUNCTIONAL REQUIREMENTS", 1, False),
        ("2.2 NON-FUNCTIONAL REQUIREMENTS", "2.2 NON-FUNCTIONAL REQUIREMENTS", 1, False),
        ("2.3 HARDWARE AND SOFTWARE SPECIFICATIONS", "2.3 HARDWARE AND SOFTWARE SPECIFICATIONS", 1, False),
        ("2.4 TECHNOLOGY STACK JUSTIFICATION", "2.4 TECHNOLOGY STACK JUSTIFICATION", 1, False),
        ("2.5 USER ROLES AND RESPONSIBILITIES", "2.5 USER ROLES AND RESPONSIBILITIES", 1, False),
        ("2.6 FEASIBILITY STUDY", "2.6 FEASIBILITY STUDY", 1, False),
        ("2.7 SYSTEM CONSTRAINTS", "2.7 SYSTEM CONSTRAINTS", 1, False),
        ("2.8 BLOCKCHAIN AND SMART CONTRACT PREREQUISITES", "2.8 BLOCKCHAIN AND SMART CONTRACT PREREQUISITES", 1, False),
        ("2.9 SECURITY AND PRIVACY REQUIREMENTS", "2.9 SECURITY AND PRIVACY REQUIREMENTS", 1, False),
        ("2.10 STAKEHOLDER RESPONSIBILITY MATRIX", "2.10 STAKEHOLDER RESPONSIBILITY MATRIX", 1, False),
        ("2.11 BLOCK DIAGRAM", "2.11 BLOCK DIAGRAM", 1, False),
        ("CHAPTER 3 – DESIGN SPECIFICATION", "CHAPTER 3", 0, True),
        ("3.1 SYSTEM ARCHITECTURE", "3.1 SYSTEM ARCHITECTURE", 1, False),
        ("3.2 SYSTEM MODULES", "3.2 SYSTEM MODULES", 1, False),
        ("3.3 USE CASES", "3.3 USE CASES", 1, False),
        ("3.4 DATA FLOW", "3.4 DATA FLOW", 1, False),
        ("3.5 DATABASE DESIGN", "3.5 DATABASE DESIGN", 1, False),
        ("3.6 BLOCKCHAIN ARCHITECTURE & SMART CONTRACT DESIGN", "3.6 BLOCKCHAIN ARCHITECTURE", 1, False),
        ("3.7 SEQUENCE FLOWS", "3.7 SEQUENCE FLOWS", 1, False),
        ("3.8 ARCHITECTURAL RESPONSIBILITIES & DEPLOYMENT TOPOLOGY", "3.8 ARCHITECTURAL RESPONSIBILITIES", 1, False),
        ("CHAPTER 4 – IMPLEMENTATION", "CHAPTER 4", 0, True),
        ("4.1 CODING STANDARDS", "4.1 CODING STANDARDS", 1, False),
        ("4.2 IMPLEMENTATION ARCHITECTURE", "4.2 IMPLEMENTATION ARCHITECTURE", 1, False),
        ("4.3 CODING DETAILS", "4.3 CODING DETAILS", 1, False),
        ("4.4 NETWORK CONFIGURATION & TESTNET DEPLOYMENT", "4.4 NETWORK CONFIGURATION", 1, False),
        ("4.5 USER INTERFACE IMPLEMENTATION & APPLICATION SCREENSHOTS", "4.5 USER INTERFACE IMPLEMENTATION", 1, False),
        ("CHAPTER 5 – SOFTWARE TESTING", "CHAPTER 5", 0, True),
        ("5.1 TESTING OBJECTIVES AND SCOPE", "5.1 TESTING OBJECTIVES", 1, False),
        ("5.2 TESTING ENVIRONMENT AND TOOLS", "5.2 TESTING ENVIRONMENT", 1, False),
        ("5.3 TESTING STRATEGIES & METHODOLOGIES", "5.3 TESTING STRATEGIES", 1, False),
        ("5.4 FUNCTIONAL & SECURITY TEST CASES", "5.4 FUNCTIONAL & SECURITY TEST CASES", 1, False),
        ("5.5 AUTOMATED TEST EXECUTION SUITE REPORT", "5.5 AUTOMATED TEST EXECUTION SUITE REPORT", 1, False),
        ("5.6 PERFORMANCE & BENCHMARKING EVALUATION", "5.6 PERFORMANCE & BENCHMARKING EVALUATION", 1, False),
        ("5.7 DISCUSSION OF RESULTS & RESOLVED DEFECTS", "5.7 DISCUSSION OF RESULTS", 1, False),
        ("CHAPTER 6 – CONCLUSION", "CHAPTER 6", 0, True),
        ("6.1 SUMMARY OF WORK", "6.1 SUMMARY OF WORK", 1, False),
        ("6.2 RESTATEMENT OF AIM AND OBJECTIVES", "6.2 RESTATEMENT OF AIM AND OBJECTIVES", 1, False),
        ("6.3 IMPLEMENTATION OUTCOMES", "6.3 IMPLEMENTATION OUTCOMES", 1, False),
        ("6.4 DESIGN AND IMPLEMENTATION ISSUES", "6.4 DESIGN AND IMPLEMENTATION ISSUES", 1, False),
        ("6.5 ADVANTAGES AND LIMITATIONS", "6.5 ADVANTAGES AND LIMITATIONS", 1, False),
        ("6.6 FUTURE AND SCOPE OF THE PROJECT", "6.6 FUTURE AND SCOPE OF THE PROJECT", 1, False),
        ("REFERENCES", "REFERENCES", 0, True)
    ]

    tables_items = [
        ("2.1", "Hardware & Software Specifications"),
        ("2.2", "Technology Stack & Framework Justifications"),
        ("2.3", "Stakeholder Responsibility Matrix"),
        ("3.1", "Major System Modules"),
        ("3.2", "Users Collection Document Schema"),
        ("3.3", "Warranties Collection Document Schema"),
        ("3.4", "Verification Logs Audit Collection Schema"),
        ("3.5", "Ethereum Sepolia Smart Contract Storage Mapping"),
        ("4.1", "MetaMask Sepolia Network Configuration Parameters"),
        ("4.2", "Alchemy Dedicated RPC Gateway Parameters"),
        ("4.3", "Frontend Client Application Modules and Responsibilities"),
        ("5.1", "Comprehensive Functional & Security Test Cases"),
        ("5.2", "Automated Test Execution Summary Report"),
        ("5.3", "Hashing Latency and Query Overhead Benchmarks"),
        ("6.1", "Comparative Evaluation with Existing Systems")
    ]

    figures_items = [
        ("2.1", "Block Diagram of Distributed System Architecture"),
        ("3.1", "System Architecture Layered Framework"),
        ("3.2", "Use-Case Diagram for Supported Actor Workflows"),
        ("3.3", "End-to-End Product Lifecycle Workflow"),
        ("3.4", "DFD Level - 1 Diagram (Operational Verification Flow)"),
        ("3.5", "DFD Level - 2 Diagram (Sub-process Hash Verification)"),
        ("3.6", "ER Diagram & State Transition Model"),
        ("3.7", "Sequence Diagram: Product Registration & Warranty Creation"),
        ("3.8", "Sequence Diagram: Zero-Gas Public Verification & Audit"),
        ("3.9", "On-Chain vs Off-Chain Architectural Responsibilities"),
        ("3.10", "Physical and Cloud Deployment Architecture"),
        ("4.1", "MetaMask Wallet Configuration Connected to Ethereum Sepolia"),
        ("4.2", "Alchemy Dedicated Sepolia RPC Gateway and API Configuration"),
        ("4.3", "MetaMask Transaction Gas Estimation and Confirmation Modal"),
        ("4.4", "Deployed WarrantyManager Smart Contract on Sepolia Etherscan"),
        ("4.5", "Manufacturer Product Management & Overview Dashboard"),
        ("4.6", "Digital Warranty Certificate Details & Cryptographic Hash Modal"),
        ("4.7", "Customer Portal Authentication & Email Verification Interface"),
        ("4.8", "Customer Personal Warranty Portfolio & Asset Tracking Dashboard"),
        ("4.9", "Enterprise Product Registration & Provisioning Interface"),
        ("4.10", "Zero-Gas Multi-Modal Warranty Verification & Search Interface"),
        ("4.11", "Multi-Step Secondary-Market Warranty Transfer Wizard"),
        ("4.12", "Blockchain Ledger Audit Log & Historical Transaction Status Interface"),
        ("5.1", "Automated Test Category & Flow Graph Distribution"),
        ("5.2", "Verification Latency vs Record Payload & Hashing Benchmark")
    ]

    return toc_items, tables_items, figures_items

def extract_exact_pages(pdf_path, toc_items, tables_items, figures_items):
    doc_pdf = pymupdf.open(pdf_path)
    total_pages = len(doc_pdf)
    print(f"[INFO] Inspecting {pdf_path} (Total Pages: {total_pages})...")

    # Locate Chapter 1 starting physical page in PDF (must be >= physical page 8)
    ch1_phys_page = None
    for p_idx in range(7, total_pages):
        text = doc_pdf[p_idx].get_text()
        if "CHAPTER 1 - INTRODUCTION" in text:
            ch1_phys_page = p_idx + 1  # 1-indexed
            break

    if not ch1_phys_page:
        ch1_phys_page = 10

    offset = ch1_phys_page - 1
    print(f"[INFO] Chapter 1 starts on physical PDF page {ch1_phys_page} (Arabic Page 1). Offset = {offset}")

    # Extract TOC heading pages
    exact_toc = []
    for display_title, search_query, lvl, is_bold in toc_items:
        found_pg = None
        for p_idx in range(offset, total_pages):
            txt = doc_pdf[p_idx].get_text()
            if search_query in txt:
                found_pg = (p_idx + 1) - offset
                break
        if found_pg is None:
            print(f"[WARN] TOC item '{search_query}' not found! Defaulting to 1")
            found_pg = 1
        exact_toc.append((display_title, found_pg, lvl, is_bold))

    # Extract Table pages
    exact_tables = []
    for t_no, title in tables_items:
        query = f"Table {t_no}:"
        found_pg = None
        for p_idx in range(offset, total_pages):
            txt = doc_pdf[p_idx].get_text()
            if query in txt:
                found_pg = (p_idx + 1) - offset
                break
        if found_pg is None:
            print(f"[WARN] Table '{query}' not found! Defaulting to 1")
            found_pg = 1
        exact_tables.append((t_no, title, found_pg))

    # Extract Figure pages
    exact_figures = []
    for f_no, title in figures_items:
        query = f"Figure {f_no}:"
        found_pg = None
        for p_idx in range(offset, total_pages):
            txt = doc_pdf[p_idx].get_text()
            if query in txt:
                found_pg = (p_idx + 1) - offset
                break
        if found_pg is None:
            print(f"[WARN] Figure '{query}' not found! Defaulting to 1")
            found_pg = 1
        exact_figures.append((f_no, title, found_pg))

    doc_pdf.close()
    return exact_toc, exact_tables, exact_figures, total_pages

def build_full_report():
    output_docx = "WarrantyVault_Project_Report_2547029.docx"
    output_pdf = "WarrantyVault_Project_Report_2547029.pdf"

    toc_items, tables_items, figures_items = get_base_definitions()

    # Create dummy initial lists with page 1
    dummy_toc = [(t[0], 1, t[2], t[3]) for t in toc_items]
    dummy_tables = [(t[0], t[1], 1) for t in tables_items]
    dummy_figures = [(f[0], f[1], 1) for f in figures_items]

    print("================================================================================")
    print("PASS 1: Assembling document to determine layout...")
    print("================================================================================")
    assemble_document(dummy_toc, dummy_tables, dummy_figures, output_docx)
    print(f"[OK] Word document saved: {output_docx}")

    print("Converting Pass 1 document to PDF via Microsoft Word COM...")
    convert_docx_to_pdf(output_docx, output_pdf)
    print(f"[OK] Pass 1 PDF generated: {output_pdf}")

    print("================================================================================")
    print("EXTRACTING EXACT PAGINATION FROM GENERATED PDF...")
    print("================================================================================")
    exact_toc, exact_tables, exact_figures, total_pages = extract_exact_pages(
        output_pdf, toc_items, tables_items, figures_items
    )

    print("\n--- Discovered Chapters & Sections ---")
    for t in exact_toc:
        if t[2] == 0:
            print(f"  {t[0]:45} -> Page {t[1]}")

    print("\n--- Discovered Tables ---")
    for t in exact_tables:
        print(f"  Table {t[0]:5}: {t[1]:45} -> Page {t[2]}")

    print("\n--- Discovered Figures ---")
    for f in exact_figures:
        print(f"  Figure {f[0]:5}: {f[1]:45} -> Page {f[2]}")

    print("================================================================================")
    print("PASS 2: Re-building document with EXACT PDF page numbers...")
    print("================================================================================")
    assemble_document(exact_toc, exact_tables, exact_figures, output_docx)
    print(f"[OK] Final Word document saved: {output_docx}")

    print("Converting final document to PDF...")
    convert_docx_to_pdf(output_docx, output_pdf)
    print(f"[OK] Final PDF generated: {output_pdf}")

    doc_final = pymupdf.open(output_pdf)
    final_count = len(doc_final)
    doc_final.close()
    print("================================================================================")
    print(f"[SUCCESS] Complete report compiled successfully! Final Page Count: {final_count} pages.")
    print("================================================================================")
    if final_count >= 45:
        print(f"[VERIFIED] Report satisfies minimum page count requirement (>= 45 pages). Current: {final_count} pages.")
    else:
        print(f"[WARN] Report is {final_count} pages, which is under the requested 45 pages.")

if __name__ == '__main__':
    build_full_report()
