import fs from "fs";
import PDFParser from "pdf2json";

export async function convertPdfToJson() {
    return new Promise((resolve, reject) => {
        const pdfParser = new PDFParser();

        pdfParser.on("pdfParser_dataError", (errData) => {
            console.error(errData.parserError);
            reject(errData.parserError);
        });

        pdfParser.on("pdfParser_dataReady", (pdfData) => {
            fs.writeFile(
                "./src/data/resume.json",
                JSON.stringify(pdfData),
                (err) => {
                    if (err) {
                        console.error(err);
                        reject(err);
                    } else {
                        console.log("resume.json created successfully.");
                        resolve();
                    }
                }
            );
        });

        pdfParser.loadPDF("./src/data/resume.pdf");
    });
}