// Test how dates are being handled
const testDate = "2025-12-30";

console.log("=== Input ===");
console.log("Input string:", testDate);

console.log("\n=== new Date(testDate) - OLD WAY ===");
const oldWay = new Date(testDate);
console.log("Date object:", oldWay);
console.log("toISOString():", oldWay.toISOString());
console.log("toISOString().split('T')[0]:", oldWay.toISOString().split('T')[0]);

console.log("\n=== new Date(testDate + 'T00:00:00') - parseLocalDate ===");
const parseLocalDate = new Date(testDate + 'T00:00:00');
console.log("Date object:", parseLocalDate);
console.log("toISOString():", parseLocalDate.toISOString());
console.log("toISOString().split('T')[0]:", parseLocalDate.toISOString().split('T')[0]);

console.log("\n=== dateToLocalString ===");
function dateToLocalString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
console.log("From oldWay:", dateToLocalString(oldWay));
console.log("From parseLocalDate:", dateToLocalString(parseLocalDate));
