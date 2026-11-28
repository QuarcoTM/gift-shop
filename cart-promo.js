import { config } from "./site-config.js";

export function discountedAmount(gross, percent = 0) {
  const cents = Math.round(gross * 100);
  return (cents - Math.round(cents * percent / 100)) / 100;
}

export function setupPromo({onChange, onChecking, isBusy, savedCode}) {
  const entry = document.querySelector("#promo-entry");
  const promoForm = document.querySelector("#promo-form");
  const input = document.querySelector("#promo-input");
  const remove = document.querySelector("#promo-remove");
  const errorMessage = document.querySelector("#promo-error");
  let checkingPromo = false;
  function setPromo(offer, error = "") {
    input.value = offer?.code || input.value;
    remove.hidden = !offer;
    errorMessage.textContent = error;
    errorMessage.hidden = !error;
    entry.open = Boolean(error);
    onChange(offer);
  }
  async function apply(code) {
    if (checkingPromo || isBusy()) return;
    checkingPromo = true;
    onChecking(true);
    input.disabled = true;
    promoForm.querySelector("button[type=submit]").disabled = true;

    try {
      const response = await fetch(config.supabaseUrl + "/rest/v1/rpc/gift_lookup_promo", {
        method: "POST", headers: {apikey: config.supabasePublishableKey, "Content-Type": "application/json"},
        body: JSON.stringify({p_code: code}), cache: "no-store"
      });
      if (!response.ok) throw Error();
      const offer = await response.json();
      if (offer && typeof offer.code === "string" && Number.isInteger(offer.percent_off)) setPromo(offer);
      else setPromo(null, "Невалиден или изтекъл промокод.");
    } catch {
      entry.open = true;
      errorMessage.textContent = "Не успяхме да проверим кода. Опитай отново.";
      errorMessage.hidden = false;
    } finally {
      checkingPromo = false;
      onChecking(false);
      input.disabled = false;
      promoForm.querySelector("button[type=submit]").disabled = false;
    }
  }
  promoForm.addEventListener("submit", event => {
    event.preventDefault();
    apply(input.value.trim());
  });
  remove.addEventListener("click", () => {
    if (checkingPromo || isBusy()) return;
    input.value = "";
    setPromo(null);
  });
  if (savedCode) {
    input.value = savedCode;
    apply(savedCode);
  }
  return setPromo;
}
