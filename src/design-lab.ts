import "./design-lab.css";

const form = document.querySelector<HTMLFormElement>("#lab-controls");
const stage = document.querySelector<HTMLElement>("#lab-stage");
const status = document.querySelector<HTMLElement>("#lab-status");
const portfolio = document.querySelector<HTMLElement>("#lab-portfolio");
const admin = document.querySelector<HTMLElement>("#lab-admin");
const caption = document.querySelector<HTMLInputElement>("#lab-caption");
const captionPreview = document.querySelector<HTMLElement>("#lab-caption-preview");

function applySettings() {
  if (!form || !stage || !status || !portfolio || !admin) return;
  const state = new FormData(form);
  const showAdmin = state.get("surface") === "admin";
  const narrow = state.get("width") === "narrow";
  stage.dataset.surface = showAdmin ? "admin" : "portfolio";
  stage.dataset.width = narrow ? "narrow" : "wide";
  stage.dataset.effects = state.has("effects") ? "on" : "off";
  portfolio.hidden = showAdmin;
  admin.hidden = !showAdmin;
  status.textContent = (showAdmin ? "Admin" : "Portfolio") + " · " + (narrow ? "Narrow" : "Wide") +
    (state.has("effects") ? "" : " · Effects off");
}
form?.addEventListener("change", applySettings);
form?.addEventListener("submit", event => event.preventDefault());
form?.addEventListener("reset", event => {
  event.preventDefault();
  form.querySelectorAll<HTMLInputElement>('input[type="radio"],input[type="checkbox"]').forEach(input => {
    input.checked = input.defaultChecked;
  });
  if (caption) caption.value = "";
  if (captionPreview) captionPreview.textContent = "Your caption preview appears here.";
  applySettings();
});
caption?.addEventListener("input", () => {
  if (captionPreview) captionPreview.textContent = caption.value.trim() || "Your caption preview appears here.";
});
applySettings();
