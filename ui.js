export const $ = (id) => document.getElementById(id);
export const note = (text) => ($("notice").textContent = text);
export function save(text, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function fileInput(load) {
  async function read(file) {
    if (!file) return;
    note("");
    try {
      await load(Array.from(file));
    } catch (e) {
      note(e.message);
    }
  }
  $("file").onchange = (e) => {
    read(e.target.files);
    e.target.value = "";
  };
  document.ondragover = (e) => {
    e.preventDefault();
    document.body.classList.add("drop");
  };
  document.ondragleave = () => document.body.classList.remove("drop");
  document.ondrop = (e) => {
    e.preventDefault();
    document.body.classList.remove("drop");
    read(e.dataTransfer.files);
  };
}
