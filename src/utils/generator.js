import * as XLSX from 'xlsx';

/**
 * Generates randomized invoice data based on budgets and state limits
 */
export const generateInvoiceData = (config, parties, hsnList) => {
  const { startInvoice, startDate, endDate } = config;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

  let currentInvoiceStr = startInvoice;
  const finalData = [];

  const incrementInvoice = (inv) => {
    return inv.replace(/\d+$/, (n) => (parseInt(n) + 1).toString().padStart(n.length, '0'));
  };

  for (let d = 0; d < daysDiff; d++) {
    const currentDate = new Date(start);
    currentDate.setDate(start.getDate() + d);
    
    // Format for Excel Display
    const dateStr = currentDate.toLocaleDateString('en-GB').replace(/\//g, '-');
    // Format for Tally XML (YYYYMMDD)
    const tallyDate = currentDate.toISOString().slice(0, 10).replace(/-/g, '');

    parties.forEach(party => {
      const dailyLimit = party.isWithinState ? 95000 : 45000;
      const baseDailyBudget = parseFloat(party.budget) / daysDiff;

      if (baseDailyBudget > dailyLimit) {
        throw new Error(`${party.name} daily average exceeds state limit.`);
      }

      // Add Random Variance (+/- ₹200 to ₹2000 per bill)
      const variance = (Math.random() * 1800 + 200) * (Math.random() > 0.5 ? 1 : -1);
      let targetBillTotal = baseDailyBudget + variance;
      
      // Cap at limit
      if (targetBillTotal > dailyLimit) targetBillTotal = dailyLimit - 500;

      // Randomize distribution among HSN items
      const weights = hsnList.map(() => Math.random() + 0.5);
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      
      let remainingBillBudget = targetBillTotal;

      hsnList.forEach((hsn, index) => {
        const unitPrice = parseFloat(hsn.price);
        let targetAmountForThisHSN = (index === hsnList.length - 1) 
            ? remainingBillBudget 
            : (weights[index] / totalWeight) * targetBillTotal;

        const qty = Math.floor(targetAmountForThisHSN / unitPrice);
        const actualTaxable = qty * unitPrice;
        remainingBillBudget -= actualTaxable;

        if (qty > 0) {
          finalData.push({
            "DATE": dateStr,
            "TALLYDATE": tallyDate, 
            "INVOICE NO.": currentInvoiceStr,
            "GSTIN": party.gstin,
            "TRADE NAME": party.name,
            "RATE": parseFloat(hsn.rate), 
            "TAXABLE": parseFloat(actualTaxable.toFixed(2)), 
            "HSN CODE(OPTIONAL)": hsn.id,
            "QTY(OPTIONAL)": parseInt(qty),
            "STATE_TYPE": party.isWithinState ? "INTRA" : "INTER"
          });
        }
      });
      currentInvoiceStr = incrementInvoice(currentInvoiceStr);
    });
  }
  return finalData;
};

/**
 * Generates Tally-compliant XML file
 */
export const generateTallyXML = (data) => {
  let xml = `<?xml version="1.0"?>
<ENVELOPE>
  <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC>
      <REQUESTDATA>`;

  // Group by Invoice Number so one voucher contains multiple items
  const groupedInvoices = data.reduce((acc, curr) => {
    if (!acc[curr["INVOICE NO."]]) acc[curr["INVOICE NO."]] = [];
    acc[curr["INVOICE NO."]].push(curr);
    return acc;
  }, {});

  Object.values(groupedInvoices).forEach(items => {
    const first = items[0];
    const totalTaxable = items.reduce((sum, i) => sum + i.TAXABLE, 0);
    const totalGST = items.reduce((sum, i) => sum + (i.TAXABLE * i.RATE / 100), 0);
    const grandTotal = (totalTaxable + totalGST).toFixed(2);

    xml += `
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="Sales Online" ACTION="Create">
            <DATE>${first.TALLYDATE}</DATE>
            <VOUCHERNUMBER>${first["INVOICE NO."]}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${first["TRADE NAME"]}</PARTYLEDGERNAME>
            <PERSISTEDVIEW>Invoice ModeView</PERSISTEDVIEW>
            <LEDGERENTRIES.LIST>
              <LEDGERNAME>${first["TRADE NAME"]}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${grandTotal}</AMOUNT>
            </LEDGERENTRIES.LIST>`;

    items.forEach(item => {
      xml += `
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>HSN ${item["HSN CODE(OPTIONAL)"]}</STOCKITEMNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${item.TAXABLE.toFixed(2)}</AMOUNT>
              <ACTUALQTY>${item["QTY(OPTIONAL)"]} PCS</ACTUALQTY>
              <BILLEDQTY>${item["QTY(OPTIONAL)"]} PCS</BILLEDQTY>
              <RATE>${(item.TAXABLE / item["QTY(OPTIONAL)"]).toFixed(2)}/PCS</RATE>
              <ACCOUNTINGALLOCATIONS.LIST>
                <LEDGERNAME>Sales @ ${item.RATE}%</LEDGERNAME>
                <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
                <AMOUNT>${item.TAXABLE.toFixed(2)}</AMOUNT>
              </ACCOUNTINGALLOCATIONS.LIST>
            </ALLINVENTORYENTRIES.LIST>`;
    });

    if (first.STATE_TYPE === "INTRA") {
      const halfTax = (totalGST / 2).toFixed(2);
      ["CGST", "SGST"].forEach(taxType => {
        xml += `<LEDGERENTRIES.LIST><LEDGERNAME>${taxType}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${halfTax}</AMOUNT></LEDGERENTRIES.LIST>`;
      });
    } else {
      xml += `<LEDGERENTRIES.LIST><LEDGERNAME>IGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${totalGST.toFixed(2)}</AMOUNT></LEDGERENTRIES.LIST>`;
    }

    xml += `</VOUCHER></TALLYMESSAGE>`;
  });

  xml += `</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

  const blob = new Blob([xml], { type: 'text/xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Tally_Import_${Date.now()}.xml`;
  link.click();
};

/**
 * Generates Excel file for human verification
 */
export const exportToExcel = (data) => {
  const cleanData = data.map(({ TALLYDATE, STATE_TYPE, ...rest }) => rest);
  const worksheet = XLSX.utils.json_to_sheet(cleanData);
  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let R = range.s.r + 1; R <= range.e.r; ++R) {
    [4, 5, 7].forEach(c => {
      const cell = worksheet[XLSX.utils.encode_cell({r:R, c})];
      if(cell) { cell.t = 'n'; cell.z = (c === 7) ? '0' : '0.00'; }
    });
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "B2B");
  XLSX.writeFile(workbook, `Verification_Sheet.xlsx`);
};