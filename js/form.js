(() => {
  const form = document.getElementById("myForm");
  if (!form) {
    throw new Error("No se encontró el formulario #myForm.");
  }

  const dialog = document.getElementById("questionnaireDialog");
  const steps = Array.from(form.querySelectorAll(".questionnaire-step"));
  const progress = document.getElementById("questionnaireProgress");
  const stepLabel = document.getElementById("questionnaireStepLabel");
  const status = document.getElementById("questionnaireStatus");
  const previousButton = document.getElementById("previousQuestionnaireStep");
  const nextButton = document.getElementById("nextQuestionnaireStep");
  const submitButton = document.getElementById("submitQuestionnaire");
  const sectionNames = [
    "Datos generales",
    "Condición física",
    "Salud",
    "Experiencia",
  ];
  const submissionUrl =
    "https://script.google.com/macros/s/AKfycby1J0hqwOej1zFFykdUDZq6dJxrHMta2YNbKRsSxMlQKTd4V_aLFc6mosoSvKf8AGQEsQ/exec";
  let currentStep = 0;

  function showStep(stepIndex) {
    currentStep = stepIndex;

    steps.forEach((step, index) => {
      step.hidden = index !== stepIndex;
      step.disabled = index !== stepIndex;
    });

    progress.value = stepIndex + 1;
    stepLabel.textContent =
      `Sección ${stepIndex + 1} de ${steps.length}: ${sectionNames[stepIndex]}`;
    previousButton.hidden = stepIndex === 0;
    nextButton.hidden = stepIndex === steps.length - 1;
    submitButton.hidden = stepIndex !== steps.length - 1;
    status.textContent = "";
    updateConditionalFields();
    // El diálogo es el que tiene el scroll: cada sección empieza arriba
    dialog.scrollTop = 0;
  }

  function validateStep(step) {
    const invalidControl = Array.from(
      step.querySelectorAll("input, textarea, select"),
    ).find((control) => !control.disabled && !control.checkValidity());

    if (invalidControl) {
      invalidControl.reportValidity();
      return false;
    }

    const conditionsGroup = step.querySelector(
      '[data-required-group="conditions"]',
    );
    if (conditionsGroup) {
      const selectedConditions = conditionsGroup.querySelectorAll(
        'input[name="conditions"]:checked',
      );
      const groupError = conditionsGroup.querySelector(
        '[data-group-error="conditions"]',
      );
      const hasCondition = selectedConditions.length > 0;

      groupError.hidden = hasCondition;
      if (!hasCondition) {
        conditionsGroup.querySelector('input[name="conditions"]').focus();
        return false;
      }
    }

    return true;
  }

  function updateConditionalFields() {
    const conditions = form.querySelectorAll('input[name="conditions"]');
    const noneOption = form.querySelector("[data-condition-none]");
    const otherOption = form.querySelector("[data-condition-other]");
    const otherDetails = form.querySelector('[name="condition_other"]');
    const otherLabel = otherDetails.closest(".questionnaire-detail");
    const medicationYes = form.querySelector("[data-medication-yes]");
    const medicationDetails = form.querySelector('[name="medication_details"]');
    const medicationLabel = medicationDetails.closest(".questionnaire-detail");
    const noneSelected = noneOption.checked;

    conditions.forEach((option) => {
      if (option !== noneOption) {
        option.disabled = noneSelected;
        if (noneSelected) option.checked = false;
      }
    });
    noneOption.disabled = Array.from(conditions).some(
      (option) => option !== noneOption && option.checked,
    );

    otherLabel.hidden = !otherOption.checked;
    otherDetails.disabled = !otherOption.checked;
    otherDetails.required = otherOption.checked;

    medicationLabel.hidden = !medicationYes.checked;
    medicationDetails.disabled = !medicationYes.checked;
    medicationDetails.required = medicationYes.checked;
  }

  function collectAnswers() {
    const formData = new FormData(form);
    const params = new URLSearchParams();

    for (const [key, value] of formData.entries()) {
      if (key !== "conditions") params.append(key, value);
    }
    params.set("conditions", formData.getAll("conditions").join(", "));

    return params;
  }

  async function sendAnswers(params) {
    // Sin "no-cors" ni headers: así se puede leer el resultado del script
    const response = await fetch(submissionUrl, {
      method: "POST",
      body: params,
    });
    const result = await response.json();
    if (result.status !== "success" || !result.clasificacion) {
      throw new Error(result.message || "El script no devolvió un resultado.");
    }
    return result;
  }

  function showResult(result) {
    const icons = {
      "Valoración médica": "warning",
      "Necesita preparación": "info",
      "Sin alertas": "success",
    };

    Swal.fire({
      icon: icons[result.clasificacion] || "info",
      title: result.titulo,
      text: `${result.mensaje} ${result.nota}`,
      confirmButtonText: "Entendido",
    });
  }

  function resetForm() {
    form.reset();
    showStep(0);
  }

  function bindEvents() {
    document.getElementById("openQuestionnaire").addEventListener("click", () => {
      showStep(currentStep);
      dialog.showModal();
    });

    document.getElementById("closeQuestionnaire").addEventListener("click", () => {
      dialog.close();
    });

    nextButton.addEventListener("click", () => {
      if (validateStep(steps[currentStep])) showStep(currentStep + 1);
    });

    previousButton.addEventListener("click", () => {
      showStep(currentStep - 1);
    });

    form.addEventListener("change", updateConditionalFields);
    dialog.addEventListener("close", resetForm);

    form.addEventListener("submit", handleSubmit);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validateStep(steps[currentStep])) return;

    steps.forEach((step) => {
      step.disabled = false;
    });

    submitButton.disabled = true;
    status.textContent = "Enviando respuestas...";

    try {
      const result = await sendAnswers(collectAnswers());
      dialog.close();
      showResult(result);
    } catch (error) {
      dialog.close();
      Swal.fire({
        icon: "error",
        title: "No pudimos mostrar tu resultado",
        text: "Es posible que tus respuestas sí se hayan guardado. Consulta con el organizador antes de enviarlas otra vez.",
      });
      console.error("Error al enviar el cuestionario:", error);
    } finally {
      submitButton.disabled = false;
      steps.forEach((step, index) => {
        step.disabled = index !== currentStep;
      });
    }
  }

  bindEvents();
  showStep(0);
})();
