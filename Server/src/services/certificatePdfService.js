const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const QRCode = require('qrcode');

const certificatePdfService = {
  /**
   * Generate standardized academic degree certificate PDF buffer
   * @param {Object} data Certificate data payload
   * @returns {Promise<Uint8Array>} Raw PDF binary buffer
   */
  async generateCertificatePdf(data) {
    const {
      certificateId,
      studentName,
      rollNumber,
      course,
      departmentName,
      institutionName = 'National Institute of Technology',
      graduationYear = 2026,
      admissionYear = 2022,
      cgpa,
      grade,
      issueDate = new Date(),
      issuingAuthority = 'Office of the Registrar',
      registrarName,
      verificationUrl,
    } = data;

    // 1. Create a blank PDF in A4 Landscape (842 x 595.28 pt)
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([842, 595.28]);
    const { width, height } = page.getSize();

    // 2. Embed Standard Fonts
    const fontTimesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    const fontTimes = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const fontTimesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
    const fontHelvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontHelveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontCourier = await pdfDoc.embedFont(StandardFonts.CourierBold);

    // Color definitions
    const navyPrimary = rgb(0.043, 0.098, 0.173); // #0B192C
    const goldAccent = rgb(0.706, 0.325, 0.039);  // #B45309
    const slateText = rgb(0.2, 0.25, 0.3);        // #334155
    const darkText = rgb(0.05, 0.05, 0.05);

    // 3. Draw Classical Archival Borders
    // Outer Border
    page.drawRectangle({
      x: 24,
      y: 24,
      width: width - 48,
      height: height - 48,
      borderColor: navyPrimary,
      borderWidth: 3,
    });

    // Inner Hairline Border
    page.drawRectangle({
      x: 32,
      y: 32,
      width: width - 64,
      height: height - 64,
      borderColor: goldAccent,
      borderWidth: 1,
    });

    // Decorative Corner Squares
    const cornerSize = 8;
    const corners = [
      { x: 36, y: height - 44 },
      { x: width - 44, y: height - 44 },
      { x: 36, y: 36 },
      { x: width - 44, y: 36 },
    ];
    corners.forEach((c) => {
      page.drawRectangle({
        x: c.x,
        y: c.y,
        width: cornerSize,
        height: cornerSize,
        color: goldAccent,
      });
    });

    // 4. Institution Header
    const instText = (institutionName || 'NATIONAL INSTITUTE OF TECHNOLOGY').toUpperCase();
    const instWidth = fontTimesBold.widthOfTextAtSize(instText, 22);
    page.drawText(instText, {
      x: (width - instWidth) / 2,
      y: height - 80,
      size: 22,
      font: fontTimesBold,
      color: navyPrimary,
    });

    const subHeaderText = 'AUTONOMOUS UNIVERSITY REGISTRY • DIGITAL CREDENTIAL ARCHIVE';
    const subHeaderWidth = fontHelveticaBold.widthOfTextAtSize(subHeaderText, 9);
    page.drawText(subHeaderText, {
      x: (width - subHeaderWidth) / 2,
      y: height - 98,
      size: 9,
      font: fontHelveticaBold,
      color: goldAccent,
    });

    // Horizontal Accent Line under Header
    page.drawLine({
      start: { x: (width - 400) / 2, y: height - 110 },
      end: { x: (width + 400) / 2, y: height - 110 },
      thickness: 1,
      color: goldAccent,
    });

    // 5. Certificate Title
    const titleText = 'OFFICIAL DEGREE CERTIFICATE';
    const titleWidth = fontTimesBold.widthOfTextAtSize(titleText, 18);
    page.drawText(titleText, {
      x: (width - titleWidth) / 2,
      y: height - 145,
      size: 18,
      font: fontTimesBold,
      color: navyPrimary,
    });

    // 6. Recipient Narrative
    const preambleText = 'This is to certify that';
    const preambleWidth = fontTimesItalic.widthOfTextAtSize(preambleText, 13);
    page.drawText(preambleText, {
      x: (width - preambleWidth) / 2,
      y: height - 180,
      size: 13,
      font: fontTimesItalic,
      color: slateText,
    });

    // Recipient Name
    const nameText = studentName || 'Student Name';
    const nameWidth = fontTimesBold.widthOfTextAtSize(nameText, 24);
    page.drawText(nameText, {
      x: (width - nameWidth) / 2,
      y: height - 215,
      size: 24,
      font: fontTimesBold,
      color: navyPrimary,
    });

    // Roll Number & Department Statement
    const rollText = `University Roll Number: ${rollNumber || 'N/A'}`;
    const rollWidth = fontHelveticaBold.widthOfTextAtSize(rollText, 11);
    page.drawText(rollText, {
      x: (width - rollWidth) / 2,
      y: height - 238,
      size: 11,
      font: fontHelveticaBold,
      color: slateText,
    });

    const completionText = `having satisfactorily fulfilled all academic requirements prescribed by the ${departmentName || 'Academic Department'}, has been officially admitted to the degree of`;
    const completionWidth = fontTimes.widthOfTextAtSize(completionText, 12);
    page.drawText(completionText, {
      x: (width - completionWidth) / 2,
      y: height - 275,
      size: 12,
      font: fontTimes,
      color: darkText,
    });

    // Degree / Course Name
    const courseText = course || 'Bachelor of Engineering';
    const courseWidth = fontTimesBold.widthOfTextAtSize(courseText, 20);
    page.drawText(courseText, {
      x: (width - courseWidth) / 2,
      y: height - 312,
      size: 20,
      font: fontTimesBold,
      color: navyPrimary,
    });

    // Academic Evaluation & Cohort Details
    const cgpaStr = cgpa ? `${cgpa} CGPA` : 'First Class';
    const gradeStr = grade ? ` • ${grade}` : '';
    const gradYr = Number(graduationYear) || 2026;
    const admYr = Number(admissionYear) || (gradYr - 4);
    const cohortStr = `Cohort: ${admYr} – ${gradYr}`;
    const evalText = `Academic Evaluation: ${cgpaStr}${gradeStr}   |   ${cohortStr}`;
    const evalWidth = fontHelvetica.widthOfTextAtSize(evalText, 11);
    page.drawText(evalText, {
      x: (width - evalWidth) / 2,
      y: height - 345,
      size: 11,
      font: fontHelvetica,
      color: slateText,
    });

    // 7. QR Code Generation & Embedding
    const qrTargetUrl = verificationUrl || `http://localhost:5173/verify/${certificateId}`;
    const qrPngBuffer = await QRCode.toBuffer(qrTargetUrl, {
      type: 'png',
      width: 140,
      margin: 1,
      color: {
        dark: '#0B192C',
        light: '#FFFFFF',
      },
    });
    const qrImage = await pdfDoc.embedPng(qrPngBuffer);
    const qrSize = 85;
    const qrX = width - 155;
    const qrY = 75;

    page.drawImage(qrImage, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize,
    });

    // QR Caption
    const qrCaption = 'Scan to Verify';
    const qrCaptionWidth = fontHelveticaBold.widthOfTextAtSize(qrCaption, 8);
    page.drawText(qrCaption, {
      x: qrX + (qrSize - qrCaptionWidth) / 2,
      y: qrY - 12,
      size: 8,
      font: fontHelveticaBold,
      color: navyPrimary,
    });

    // 8. Bottom Left: Issue Details, Authorized Registrar Signature & Serial ID
    const formattedDate = issueDate instanceof Date 
      ? issueDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : String(issueDate);

    // Authorized Registrar Digital Signature (Stylized script)
    const rawRegistrar = (registrarName || 'Dr. Rajesh K. Verma').trim();
    const signatoryText = rawRegistrar.startsWith('Dr.') || rawRegistrar.startsWith('Prof.')
      ? rawRegistrar
      : `Dr. ${rawRegistrar}`;

    page.drawText(signatoryText, {
      x: 88,
      y: 145,
      size: 19,
      font: fontTimesItalic,
      color: navyPrimary,
    });

    // Authority Signature Line
    page.drawLine({
      start: { x: 75, y: 135 },
      end: { x: 275, y: 135 },
      thickness: 1,
      color: navyPrimary,
    });

    page.drawText(issuingAuthority || 'Office of the Registrar', {
      x: 75,
      y: 120,
      size: 10,
      font: fontHelveticaBold,
      color: navyPrimary,
    });

    page.drawText(`Date of Issue: ${formattedDate}`, {
      x: 75,
      y: 104,
      size: 9,
      font: fontHelvetica,
      color: slateText,
    });

    // Serial Certificate ID (Monospace in bold)
    page.drawText('Certificate Serial ID:', {
      x: 75,
      y: 84,
      size: 9,
      font: fontHelveticaBold,
      color: navyPrimary,
    });

    page.drawText(certificateId, {
      x: 185,
      y: 84,
      size: 10,
      font: fontCourier,
      color: goldAccent,
    });

    // 9. Institutional Security Footnote
    const footerText = 'Cryptographic SHA-256 certificate digest & verification proof registered on CertiChain Decentralized Ledger.';
    const footerWidth = fontHelvetica.widthOfTextAtSize(footerText, 7.5);
    page.drawText(footerText, {
      x: (width - footerWidth) / 2,
      y: 45,
      size: 7.5,
      font: fontHelvetica,
      color: slateText,
    });

    // 10. Save and return exact binary PDF bytes
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  },
};

module.exports = certificatePdfService;
