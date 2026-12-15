// Explicit currency units avoid floating-point false losses and inconsistent rounding.
const guestMoneyUnits=(value,currency='USD')=>{
 if(!Number.isFinite(value)||value<0||value>1e12)throw Error('Enter valid non-negative amounts.');
 const digits=new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
 const parts=String(value).split('.');
 if(!/^\d+$/.test(parts[0])||(parts[1]!==undefined&&(!/^\d+$/.test(parts[1])||parts[1].length>digits)))throw Error('Enter amounts using the selected currency’s supported decimal precision.');
 return Number(parts[0])*10**digits+Number((parts[1]||'').padEnd(digits,'0'));
};
const guestCalculation=({revenue,cost,expenses,cash},currency='USD')=>{
 const factor=10**new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
 const r=guestMoneyUnits(revenue,currency),c=guestMoneyUnits(cost,currency),e=guestMoneyUnits(expenses,currency),a=cash===null?null:guestMoneyUnits(cash,currency);
 return {gross:(r-c)/factor,operating:(r-c-e)/factor,margin:r>0?(r-c)/r*100:null,cash:a===null?null:a/factor};
};
// Contributions are differences in exact minor units, not inferred causes.
const guestPeriodComparison=(current,previous,currency='USD')=>{
 const inputs=[previous.revenue,previous.cost,previous.expenses];
 if(inputs.every(x=>x===null))return null;
 if(inputs.some(x=>x===null))throw Error('Enter all three previous-period amounts, or leave them all blank.');
 const factor=10**new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
 const now=guestCalculation({...current,cash:null},currency),before=guestCalculation({...previous,cash:null},currency);
 const r=guestMoneyUnits(current.revenue,currency)-guestMoneyUnits(previous.revenue,currency),c=guestMoneyUnits(previous.cost,currency)-guestMoneyUnits(current.cost,currency),e=guestMoneyUnits(previous.expenses,currency)-guestMoneyUnits(current.expenses,currency);
 return {previousOperating:before.operating,operatingChange:(r+c+e)/factor,
  contributions:[['Revenue change',r/factor],['Direct cost change',c/factor],['Operating expense change',e/factor]],
  marginChange:now.margin===null||before.margin===null?null:now.margin-before.margin};
};
// Choose an evidence-based priority without claiming the underlying cause.
const guestPriority=(result,comparison,revenue)=>{
 const adverse=comparison?.contributions.filter(([,amount])=>amount<0).reduce((worst,item)=>!worst||item[1]<worst[1]?item:worst,null);
 if(adverse)return {label:adverse[0],amount:adverse[1],action:adverse[0]==='Revenue change'?'Review sales volume and pricing before changing spending.':adverse[0]==='Direct cost change'?'Review unit costs, supplier prices and product mix.':'Review recurring expenses and identify avoidable overhead.'};
 if(result.operating<0)return {action:'Review direct costs and overhead before committing to additional spending.'};
 if(revenue===0)return {action:'Record revenue for a meaningful margin analysis.'};
 return {action:'Compare this result with the next reporting period to measure progress.'};
};
const guestIndustryFocus={
 Retail:['Review product margins, stock turnover and reorder timing.','Track sales and inventory regularly.'],
 Restaurant:['Review ingredient costs, food waste and order profitability.','Track daily orders and ingredient consumption.'],
 'E-commerce':['Review product margins, fulfillment costs and returns.','Track order costs, returns and sales by channel.'],
 Manufacturing:['Review materials, production costs and output efficiency.','Track production batches and direct material costs.'],
 Services:['Review project margins, time and outstanding invoices.','Track billable work and receivables.'],
 Wholesale:['Review order margins, stock and customer credit.','Track bulk orders and outstanding invoices.'],
 Freelance:['Review project income, direct expenses and cash.','Track billable hours and overdue invoices.'],
 Startup:['Review operating costs, revenue and cash runway.','Track actual monthly expenses and cash balance.'],
 Other:['Review revenue, costs and cash for your business model.','Track the records that matter to your operations.']
};
const guestModelLabels={
 'Product sales':['Sales revenue','Cost of goods sold'],
 'Services / projects':['Service / project revenue','Direct delivery costs'],
 Subscription:['Subscription revenue','Direct subscription delivery costs'],
 'Commission / marketplace':['Commission revenue','Direct marketplace costs'],
 'Mixed / other':['Revenue','Direct costs']
};
const guestPersonalize=({industry,model,size})=>{
 const [focus,next]=guestIndustryFocus[industry]||guestIndustryFocus.Other;
 const [revenue,cost]=guestModelLabels[model]||guestModelLabels['Mixed / other'];
 return {focus,next:next+(size==='Enterprise'?' Review results by department and reporting period.':size==='Medium'?' Compare performance across teams or locations.':' Start with one consistent reporting period.'),revenue,cost};
};
const guestTranslations={
"How it works":["कैसे काम करता है", "Cómo funciona"],
"Daily use":["दैनिक उपयोग", "Uso diario"],
"User guide":["उपयोगकर्ता मार्गदर्शिका", "Guía de usuario"],
"Public navigation":["सार्वजनिक नेविगेशन", "Navegación pública"],
"Business improvement cycle":["व्यवसाय सुधार चक्र", "Ciclo de mejora empresarial"],
"Understand your business":["अपना व्यवसाय समझें", "Comprende tu negocio"],
"Start with your own records":["अपने रिकॉर्ड से शुरू करें", "Empieza con tus propios registros"],
"Identify the next action":["अगला कदम पहचानें", "Identifica la próxima acción"],
"Choose an improvement":["एक सुधार चुनें", "Elige una mejora"],
"Measure real impact":["वास्तविक प्रभाव मापें", "Mide el impacto real"],
"Compare actual results":["वास्तविक परिणामों की तुलना करें", "Compara los resultados reales"],
"Read the user guide":["उपयोगकर्ता मार्गदर्शिका पढ़ें", "Lee la guía de usuario"],
"How BizPilot works":["BizPilot कैसे काम करता है", "Cómo funciona BizPilot"],
"A repeatable workflow, from today’s records to your next decision.":["आज के रिकॉर्ड से अगले निर्णय तक दोहराने योग्य प्रक्रिया।", "Un flujo repetible, desde los registros de hoy hasta tu próxima decisión."],
"Set up your business":["अपना व्यवसाय सेट करें", "Configura tu negocio"],
"Choose your industry, business model, size and currency. Begin without sample data.":["अपना उद्योग, व्यवसाय मॉडल, आकार और मुद्रा चुनें। नमूना डेटा के बिना शुरू करें।", "Elige sector, modelo, tamaño y moneda. Empieza sin datos de ejemplo."],
"Record and analyze":["दर्ज करें और विश्लेषण करें", "Registra y analiza"],
"Enter sales, direct costs, operating expenses and optional cash from the same period.":["एक ही अवधि की बिक्री, प्रत्यक्ष लागत, परिचालन व्यय और वैकल्पिक नकदी दर्ज करें।", "Introduce ventas, costes directos, gastos operativos y efectivo opcional del mismo período."],
"Act and measure":["कार्रवाई करें और मापें", "Actúa y mide"],
"Review the operating result, choose an action, then compare the next equal reporting period.":["परिचालन परिणाम देखें, कार्रवाई चुनें और अगली समान अवधि से तुलना करें।", "Revisa el resultado operativo, elige una acción y compara el siguiente período equivalente."],
"Make it a daily habit":["इसे दैनिक आदत बनाएं", "Conviértelo en un hábito diario"],
"Use a consistent currency and reporting period. The authenticated workspace is for saved records; guest analysis remains temporary.":["एक ही मुद्रा और रिपोर्टिंग अवधि रखें। लॉगिन वाला कार्यक्षेत्र रिकॉर्ड सहेजता है; गेस्ट विश्लेषण अस्थायी है।", "Usa una moneda y un período coherentes. El espacio autenticado guarda registros; el análisis como invitado es temporal."],
"Open the daily routine guide":["दैनिक दिनचर्या मार्गदर्शिका खोलें", "Abre la guía de rutina diaria"],
"Morning":["सुबह", "Por la mañana"],
"During the day":["दिन के दौरान", "Durante el día"],
"End of day":["दिन के अंत में", "Al final del día"],
"Review cash, stock and outstanding orders or invoices.":["नकदी, स्टॉक और बकाया ऑर्डर या चालान देखें।", "Revisa efectivo, inventario y pedidos o facturas pendientes."],
"Record actual transactions and review changes before approving actions.":["वास्तविक लेनदेन दर्ज करें और कार्रवाई स्वीकृत करने से पहले बदलाव देखें।", "Registra transacciones reales y revisa cambios antes de aprobar acciones."],
"Check results, export what you need and plan the next priority.":["परिणाम देखें, ज़रूरी जानकारी निर्यात करें और अगली प्राथमिकता तय करें।", "Comprueba resultados, exporta lo necesario y planifica la próxima prioridad."],
"Built for business, wherever you work":["व्यवसाय के लिए, आप जहाँ भी काम करें", "Para tu negocio, estés donde estés"],
"Use English, Hindi or Spanish in the guest workspace. Choose INR, USD, EUR, GBP, AED or JPY; each analysis uses one currency.":["गेस्ट कार्यक्षेत्र में अंग्रेज़ी, हिंदी या स्पैनिश चुनें। INR, USD, EUR, GBP, AED या JPY में से चुनें; हर विश्लेषण में एक मुद्रा होती है।", "Usa inglés, hindi o español como invitado. Elige INR, USD, EUR, GBP, AED o JPY; cada análisis utiliza una moneda."],
"Supported guest currencies":["समर्थित गेस्ट मुद्राएँ", "Monedas admitidas para invitados"],
 "Language": [
  "भाषा",
  "Idioma"
 ],
 "Business operating platform": [
  "व्यवसाय संचालन प्लेटफ़ॉर्म",
  "Plataforma de gestión empresarial"
 ],
 "Sign in": [
  "साइन इन",
  "Iniciar sesión"
 ],
 "THE INTELLIGENT BUSINESS WORKSPACE": [
  "स्मार्ट व्यवसाय कार्यक्षेत्र",
  "EL ESPACIO DE TRABAJO EMPRESARIAL INTELIGENTE"
 ],
 "Make every business decision": [
  "हर व्यावसायिक निर्णय को",
  "Haz que cada decisión empresarial"
 ],
 "count.": [
  "महत्वपूर्ण बनाएं।",
  "cuente."
 ],
 "Understand sales, costs, cash flow and inventory, find problems, choose the right action and measure what changes. One workspace designed around your business — not someone else's numbers.": [
  "बिक्री, लागत, नकदी प्रवाह और स्टॉक समझें, समस्याएं पहचानें और बदलाव मापें। आपके अपने व्यवसाय के लिए एक कार्यक्षेत्र।",
  "Comprende ventas, costes, flujo de caja e inventario, identifica problemas, elige acciones y mide los cambios. Un espacio para tu propio negocio."
 ],
 "01   Understand your business": [
  "01   अपना व्यवसाय समझें",
  "01   Comprende tu negocio"
 ],
 "02   Identify the next action": [
  "02   अगला कदम पहचानें",
  "02   Identifica la siguiente acción"
 ],
 "03   Measure real impact": [
  "03   वास्तविक प्रभाव मापें",
  "03   Mide el impacto real"
 ],
 "Explore your own business": [
  "अपने व्यवसाय को समझें",
  "Explora tu negocio"
 ],
 "For independent owners, growing teams and enterprise operations.": [
  "स्वतंत्र उद्यमियों, बढ़ती टीमों और बड़े व्यवसायों के लिए।",
  "Para propietarios independientes, equipos en crecimiento y empresas."
 ],
 "YOUR BUSINESS · YOUR DATA": [
  "आपका व्यवसाय · आपका डेटा",
  "TU NEGOCIO · TUS DATOS"
 ],
 "Build your workspace": [
  "अपना कार्यक्षेत्र बनाएं",
  "Crea tu espacio de trabajo"
 ],
 "No sample data or account required to begin. Start with your own business details.": [
  "शुरू करने के लिए नमूना डेटा या खाता आवश्यक नहीं। अपने व्यवसाय की जानकारी भरें।",
  "No necesitas datos de ejemplo ni una cuenta. Empieza con los datos de tu negocio."
 ],
 "Business name": [
  "व्यवसाय का नाम",
  "Nombre del negocio"
 ],
 "Industry": [
  "उद्योग",
  "Sector"
 ],
 "Choose industry": [
  "उद्योग चुनें",
  "Selecciona el sector"
 ],
 "Retail": [
  "खुदरा",
  "Comercio minorista"
 ],
 "Restaurant": [
  "रेस्तरां",
  "Restaurante"
 ],
 "E-commerce": [
  "ई-कॉमर्स",
  "Comercio electrónico"
 ],
 "Manufacturing": [
  "निर्माण",
  "Fabricación"
 ],
 "Services": [
  "सेवाएं",
  "Servicios"
 ],
 "Wholesale": [
  "थोक",
  "Comercio mayorista"
 ],
 "Freelance": [
  "स्वतंत्र पेशेवर",
  "Profesional independiente"
 ],
 "Startup": [
  "स्टार्टअप",
  "Empresa emergente"
 ],
 "Other": [
  "अन्य",
  "Otro"
 ],
 "Business size": [
  "व्यवसाय का आकार",
  "Tamaño del negocio"
 ],
 "Choose size": [
  "आकार चुनें",
  "Selecciona el tamaño"
 ],
 "Small": [
  "छोटा",
  "Pequeño"
 ],
 "Medium": [
  "मध्यम",
  "Mediano"
 ],
 "Enterprise": [
  "बड़ा",
  "Empresa"
 ],
 "Business model": [
  "व्यवसाय मॉडल",
  "Modelo de negocio"
 ],
 "How do you earn?": [
  "आप कैसे कमाते हैं?",
  "¿Cómo generas ingresos?"
 ],
 "Product sales": [
  "उत्पाद बिक्री",
  "Venta de productos"
 ],
 "Services / projects": [
  "सेवाएं / परियोजनाएं",
  "Servicios / proyectos"
 ],
 "Subscription": [
  "सदस्यता",
  "Suscripción"
 ],
 "Commission / marketplace": [
  "कमीशन / मार्केटप्लेस",
  "Comisión / mercado"
 ],
 "Mixed / other": [
  "मिश्रित / अन्य",
  "Mixto / otro"
 ],
 "Currency": [
  "मुद्रा",
  "Moneda"
 ],
 "What does your business do? (optional)": [
  "आपका व्यवसाय क्या करता है? (वैकल्पिक)",
  "¿Qué hace tu negocio? (opcional)"
 ],
 "Create my workspace": [
  "मेरा कार्यक्षेत्र बनाएं",
  "Crear mi espacio"
 ],
 "Guest workspace is temporary and stays in this browser tab. For saved records,": [
  "अतिथि कार्यक्षेत्र अस्थायी है और इसी ब्राउज़र टैब में रहता है। रिकॉर्ड सहेजने के लिए,",
  "El espacio de invitado es temporal y permanece en esta pestaña. Para guardar registros,"
 ],
 "open the private workspace": [
  "निजी कार्यक्षेत्र खोलें",
  "abre el espacio privado"
 ],
 "open the private workspace (ChatGPT sign-in)": [
  "निजी कार्यक्षेत्र खोलें (ChatGPT साइन इन)",
  "abre el espacio privado (acceso con ChatGPT)"
 ],
 "Open private workspace": [
  "निजी कार्यक्षेत्र खोलें",
  "Abrir espacio privado"
 ],
 "Open private workspace (ChatGPT sign-in)": [
  "निजी कार्यक्षेत्र खोलें (ChatGPT साइन इन)",
  "Abrir espacio privado (acceso con ChatGPT)"
 ],
 "01 / VISIBILITY": [
  "01 / दृश्यता",
  "01 / VISIBILIDAD"
 ],
 "Know your numbers.": [
  "अपने आंकड़े जानें।",
  "Conoce tus cifras."
 ],
 "Use actual revenue, costs and cash to understand performance. Compare two equal reporting periods to see what changed your operating result.": [
  "वास्तविक आय, लागत और नकदी से प्रदर्शन समझें। दो समान अवधियों के परिचालन परिणाम की तुलना करें।",
  "Usa ingresos, costes y efectivo reales para comprender el rendimiento. Compara dos periodos iguales para ver qué cambió el resultado operativo."
 ],
 "02 / INTELLIGENCE": [
  "02 / बुद्धिमत्ता",
  "02 / INTELIGENCIA"
 ],
 "Focus on the right problem.": [
  "सही समस्या पर ध्यान दें।",
  "Céntrate en el problema adecuado."
 ],
 "Industry-specific guidance based on your business model and scale.": [
  "व्यवसाय मॉडल और आकार के अनुसार मार्गदर्शन।",
  "Orientación sectorial según el modelo y tamaño de tu negocio."
 ],
 "03 / ACTION": [
  "03 / कार्रवाई",
  "03 / ACCIÓN"
 ],
 "Move from insight to action.": [
  "जानकारी से कार्रवाई तक।",
  "Pasa del análisis a la acción."
 ],
 "Compare results over time. Keep ongoing records in your private workspace when sign-in is available.": [
  "समय के साथ परिणामों की तुलना करें। साइन इन करके निजी कार्यक्षेत्र में रिकॉर्ड रखें।",
  "Compara resultados a lo largo del tiempo. Guarda registros en tu espacio privado cuando puedas iniciar sesión."
 ],
 "YOUR BUSINESS WORKSPACE": [
  "आपका व्यवसाय कार्यक्षेत्र",
  "TU ESPACIO EMPRESARIAL"
 ],
 "Edit business profile": [
  "व्यवसाय प्रोफ़ाइल बदलें",
  "Editar perfil del negocio"
 ],
 "YOUR ACTUAL BUSINESS DATA": [
  "आपके वास्तविक व्यवसाय के आंकड़े",
  "TUS DATOS EMPRESARIALES REALES"
 ],
 "Enter your figures": [
  "अपने आंकड़े भरें",
  "Introduce tus cifras"
 ],
 "Use totals from the same reporting period. No figures are pre-filled.": [
  "एक ही रिपोर्टिंग अवधि के कुल आंकड़े भरें। कोई आंकड़ा पहले से नहीं भरा है।",
  "Usa totales del mismo periodo. No hay cifras precargadas."
 ],
 "Revenue": [
  "आय",
  "Ingresos"
 ],
 "Direct costs": [
  "प्रत्यक्ष लागत",
  "Costes directos"
 ],
 "Operating expenses": [
  "परिचालन खर्च",
  "Gastos operativos"
 ],
 "Available cash (optional)": [
  "उपलब्ध नकदी (वैकल्पिक)",
  "Efectivo disponible (opcional)"
 ],
 "Compare a previous period (optional)": [
  "पिछली अवधि से तुलना (वैकल्पिक)",
  "Comparar un periodo anterior (opcional)"
 ],
 "Use the same currency, accounting basis and reporting duration. Leave all three blank for a single-period snapshot.": [
  "समान मुद्रा, लेखांकन आधार और अवधि रखें। एक अवधि के लिए तीनों खाली छोड़ें।",
  "Usa la misma moneda, criterio contable y duración. Deja los tres campos vacíos para analizar un solo periodo."
 ],
 "Previous revenue": [
  "पिछली आय",
  "Ingresos anteriores"
 ],
 "Previous direct costs": [
  "पिछली प्रत्यक्ष लागत",
  "Costes directos anteriores"
 ],
 "Previous operating expenses": [
  "पिछले परिचालन खर्च",
  "Gastos operativos anteriores"
 ],
 "Analyze my business": [
  "मेरे व्यवसाय का विश्लेषण करें",
  "Analizar mi negocio"
 ],
 "YOUR BUSINESS SNAPSHOT": [
  "आपके व्यवसाय का सारांश",
  "RESUMEN DE TU NEGOCIO"
 ],
 "Results": [
  "परिणाम",
  "Resultados"
 ],
 "Enter your figures to calculate your own results.": [
  "अपने परिणाम पाने के लिए आंकड़े भरें।",
  "Introduce tus cifras para calcular tus resultados."
 ],
 "Download analysis": [
  "विश्लेषण डाउनलोड करें",
  "Descargar análisis"
 ],
 "Indicative operating result before tax and other unentered items. Not an audited financial statement.": [
  "कर और अन्य न भरी गई मदों से पहले का सांकेतिक परिणाम। ऑडिट किया हुआ वित्तीय विवरण नहीं।",
  "Resultado operativo orientativo antes de impuestos y otros conceptos no introducidos. No es un estado financiero auditado."
 ],
 "Your next steps": [
  "आपके अगले कदम",
  "Tus próximos pasos"
 ],
 "For ongoing tracking, AI tools, invoices and approved actions, use the authenticated cloud workspace. Guest analysis is not saved.": [
  "निरंतर ट्रैकिंग, AI उपकरण, चालान और स्वीकृत कार्रवाइयों के लिए निजी क्लाउड कार्यक्षेत्र का उपयोग करें। अतिथि विश्लेषण सहेजा नहीं जाता।",
  "Para seguimiento, herramientas de IA, facturas y acciones aprobadas, usa el espacio autenticado. El análisis de invitado no se guarda."
 ],
 "Founder & Developer · BizPilot AI": [
  "संस्थापक और डेवलपर · BizPilot AI",
  "Fundador y desarrollador · BizPilot AI"
 ],
 "Built for decisions that matter.": [
  "महत्वपूर्ण निर्णयों के लिए बनाया गया।",
  "Creado para decisiones que importan."
 ],
 "Help & support": [
  "सहायता",
  "Ayuda y soporte"
 ],
 "Connect with Rahul": [
  "राहुल से जुड़ें",
  "Contacta con Rahul"
 ],
 "Help shape BizPilot AI": [
  "BizPilot AI को बेहतर बनाने में मदद करें",
  "Ayuda a mejorar BizPilot AI"
 ],
 "Business owners and teams can request an early pilot and share feedback about real workflows. Participation is optional; do not send private customer records, payment information or credentials.": [
  "व्यवसाय मालिक और टीम शुरुआती पायलट का अनुरोध कर सकते हैं और वास्तविक कार्यप्रवाह पर सुझाव दे सकते हैं। भागीदारी वैकल्पिक है; निजी ग्राहक रिकॉर्ड, भुगतान जानकारी या पासवर्ड न भेजें।",
  "Propietarios y equipos pueden solicitar un piloto inicial y compartir comentarios sobre procesos reales. Participar es opcional; no envíes datos privados de clientes, información de pagos ni credenciales."
 ],
 "Request a pilot by email": [
  "ईमेल से पायलट का अनुरोध करें",
  "Solicitar un piloto por correo"
 ],
 "Your business name": [
  "आपके व्यवसाय का नाम",
  "Nombre de tu negocio"
 ],
 "Briefly describe your business": [
  "अपने व्यवसाय का संक्षिप्त विवरण",
  "Breve descripción del negocio"
 ],
 "Enter amount": [
  "राशि भरें",
  "Introduce el importe"
 ],
 "Sales revenue": [
  "बिक्री आय",
  "Ingresos por ventas"
 ],
 "Cost of goods sold": [
  "बेचे गए सामान की लागत",
  "Coste de ventas"
 ],
 "Service / project revenue": [
  "सेवा / परियोजना आय",
  "Ingresos por servicios / proyectos"
 ],
 "Direct delivery costs": [
  "प्रत्यक्ष सेवा लागत",
  "Costes directos de prestación"
 ],
 "Subscription revenue": [
  "सदस्यता आय",
  "Ingresos por suscripciones"
 ],
 "Direct subscription delivery costs": [
  "प्रत्यक्ष सदस्यता लागत",
  "Costes directos de suscripción"
 ],
 "Commission revenue": [
  "कमीशन आय",
  "Ingresos por comisiones"
 ],
 "Direct marketplace costs": [
  "प्रत्यक्ष मार्केटप्लेस लागत",
  "Costes directos del mercado"
 ],
 "Review product margins, stock turnover and reorder timing.": [
  "उत्पाद मार्जिन, स्टॉक टर्नओवर और पुनः ऑर्डर का समय देखें।",
  "Revisa los márgenes, la rotación de existencias y la reposición."
 ],
 "Track sales and inventory regularly.": [
  "बिक्री और स्टॉक नियमित रूप से दर्ज करें।",
  "Registra las ventas y el inventario de forma regular."
 ],
 "Review ingredient costs, food waste and order profitability.": [
  "सामग्री लागत, खाद्य अपव्यय और ऑर्डर लाभ देखें।",
  "Revisa los costes de ingredientes, desperdicios y rentabilidad de pedidos."
 ],
 "Track daily orders and ingredient consumption.": [
  "दैनिक ऑर्डर और सामग्री खपत दर्ज करें।",
  "Registra pedidos diarios y consumo de ingredientes."
 ],
 "Review product margins, fulfillment costs and returns.": [
  "उत्पाद मार्जिन, डिलीवरी लागत और रिटर्न देखें।",
  "Revisa márgenes, costes de entrega y devoluciones."
 ],
 "Track order costs, returns and sales by channel.": [
  "चैनल के अनुसार ऑर्डर लागत, रिटर्न और बिक्री दर्ज करें।",
  "Registra costes de pedidos, devoluciones y ventas por canal."
 ],
 "Review materials, production costs and output efficiency.": [
  "सामग्री, उत्पादन लागत और दक्षता देखें।",
  "Revisa materiales, costes de producción y eficiencia."
 ],
 "Track production batches and direct material costs.": [
  "उत्पादन बैच और प्रत्यक्ष सामग्री लागत दर्ज करें।",
  "Registra lotes de producción y costes directos de materiales."
 ],
 "Review project margins, time and outstanding invoices.": [
  "परियोजना मार्जिन, समय और बकाया चालान देखें।",
  "Revisa márgenes de proyectos, tiempo y facturas pendientes."
 ],
 "Track billable work and receivables.": [
  "बिल योग्य काम और प्राप्तियों को दर्ज करें।",
  "Registra trabajo facturable y cuentas por cobrar."
 ],
 "Review order margins, stock and customer credit.": [
  "ऑर्डर मार्जिन, स्टॉक और ग्राहक उधार देखें।",
  "Revisa márgenes de pedidos, existencias y crédito a clientes."
 ],
 "Track bulk orders and outstanding invoices.": [
  "थोक ऑर्डर और बकाया चालान दर्ज करें।",
  "Registra pedidos al por mayor y facturas pendientes."
 ],
 "Review project income, direct expenses and cash.": [
  "परियोजना आय, प्रत्यक्ष खर्च और नकदी देखें।",
  "Revisa ingresos de proyectos, gastos directos y efectivo."
 ],
 "Track billable hours and overdue invoices.": [
  "बिल योग्य घंटे और अतिदेय चालान दर्ज करें।",
  "Registra horas facturables y facturas vencidas."
 ],
 "Review operating costs, revenue and cash runway.": [
  "परिचालन लागत, आय और नकदी की अवधि देखें।",
  "Revisa costes operativos, ingresos y autonomía de caja."
 ],
 "Track actual monthly expenses and cash balance.": [
  "वास्तविक मासिक खर्च और नकद शेष दर्ज करें।",
  "Registra gastos mensuales reales y saldo de caja."
 ],
 "Review revenue, costs and cash for your business model.": [
  "अपने व्यवसाय मॉडल की आय, लागत और नकदी देखें।",
  "Revisa ingresos, costes y efectivo de tu modelo de negocio."
 ],
 "Track the records that matter to your operations.": [
  "अपने संचालन के लिए महत्वपूर्ण रिकॉर्ड रखें।",
  "Registra los datos relevantes para tus operaciones."
 ],
 "Review results by department and reporting period.": [
  "विभाग और रिपोर्टिंग अवधि के अनुसार परिणाम देखें।",
  "Revisa resultados por departamento y periodo."
 ],
 "Compare performance across teams or locations.": [
  "टीमों या स्थानों के प्रदर्शन की तुलना करें।",
  "Compara rendimiento entre equipos o ubicaciones."
 ],
 "Start with one consistent reporting period.": [
  "एक सुसंगत रिपोर्टिंग अवधि से शुरू करें।",
  "Empieza con un periodo de reporte consistente."
 ],
 "Gross profit": [
  "सकल लाभ",
  "Beneficio bruto"
 ],
 "Operating result": [
  "परिचालन परिणाम",
  "Resultado operativo"
 ],
 "Gross margin": [
  "सकल मार्जिन",
  "Margen bruto"
 ],
 "Available cash": [
  "उपलब्ध नकदी",
  "Efectivo disponible"
 ],
 "Not available": [
  "उपलब्ध नहीं",
  "No disponible"
 ],
 "Not entered": [
  "दर्ज नहीं",
  "No introducido"
 ],
 "Previous operating result": [
  "पिछला परिचालन परिणाम",
  "Resultado operativo anterior"
 ],
 "Operating result change": [
  "परिचालन परिणाम में बदलाव",
  "Cambio en resultado operativo"
 ],
 "Revenue change · effect on result": [
  "आय में बदलाव · परिणाम पर प्रभाव",
  "Cambio de ingresos · efecto en resultado"
 ],
 "Direct cost change · effect on result": [
  "प्रत्यक्ष लागत में बदलाव · परिणाम पर प्रभाव",
  "Cambio de costes directos · efecto en resultado"
 ],
 "Operating expense change · effect on result": [
  "परिचालन खर्च में बदलाव · परिणाम पर प्रभाव",
  "Cambio de gastos operativos · efecto en resultado"
 ],
 "Gross margin change": [
  "सकल मार्जिन में बदलाव",
  "Cambio de margen bruto"
 ],
 "Enter valid non-negative amounts.": [
  "मान्य गैर-ऋणात्मक राशियां भरें।",
  "Introduce importes válidos no negativos."
 ],
 "Enter all three previous-period amounts, or leave them all blank.": [
  "पिछली अवधि की तीनों राशियां भरें या सभी खाली छोड़ें।",
  "Introduce los tres importes anteriores o deja todos vacíos."
 ],
 "Enter revenue, direct costs and operating expenses.": [
  "आय, प्रत्यक्ष लागत और परिचालन खर्च भरें।",
  "Introduce ingresos, costes directos y gastos operativos."
 ],
 "Changes in revenue, direct costs and operating expenses reconcile to the change in operating result, before rounding. This comparison describes the entered amounts, not why they changed.": [
  "आय, प्रत्यक्ष लागत और परिचालन खर्च के बदलाव, राउंडिंग से पहले, परिचालन परिणाम के बदलाव के बराबर हैं। यह तुलना बदलाव बताती है, कारण नहीं।",
  "Los cambios de ingresos, costes directos y gastos operativos concilian con el cambio del resultado antes del redondeo. La comparación describe importes, no sus causas."
 ],
 "Operating costs exceed revenue. Review direct costs and overhead before committing to additional spending.": [
  "परिचालन लागत आय से अधिक है। अतिरिक्त खर्च से पहले प्रत्यक्ष लागत और ओवरहेड देखें।",
  "Los costes operativos superan los ingresos. Revisa costes directos y generales antes de asumir gastos adicionales."
 ],
 "Record revenue for a meaningful margin analysis.": [
  "मार्जिन विश्लेषण के लिए आय दर्ज करें।",
  "Registra ingresos para analizar el margen."
 ],
 "Compare this result with the next reporting period to measure progress.": [
  "प्रगति मापने के लिए अगली अवधि से तुलना करें।",
  "Compara con el siguiente periodo para medir el progreso."
 ],
 "Figures changed. Analyze again to refresh results.": [
  "आंकड़े बदले हैं। परिणाम अपडेट करने के लिए फिर विश्लेषण करें।",
  "Las cifras han cambiado. Vuelve a analizar para actualizar los resultados."
 ],
 "BizPilot AI | Business analysis": [
  "BizPilot AI | व्यवसाय विश्लेषण",
  "BizPilot AI | Análisis empresarial"
 ],
 "Business": [
  "व्यवसाय",
  "Negocio"
 ],
 "Model": [
  "मॉडल",
  "Modelo"
 ],
 "Indicative result based on entered figures; not audited.": [
  "भरे गए आंकड़ों पर आधारित सांकेतिक परिणाम; ऑडिट नहीं किया गया।",
  "Resultado orientativo según cifras introducidas; no auditado."
 ],
 "Business analysis": [
  "व्यवसाय विश्लेषण",
  "Análisis empresarial"
 ],
 "Business capabilities": [
  "व्यावसायिक क्षमताएँ",
  "Capacidades empresariales"
 ],
 "BizPilot AI | Business performance, cash flow and inventory": [
  "BizPilot AI | व्यवसाय प्रदर्शन, नकदी प्रवाह और इन्वेंट्री",
  "BizPilot AI | Rendimiento empresarial, flujo de caja e inventario"
 ],
 "Operating loss": [
  "परिचालन घाटा",
  "Pérdida operativa"
 ],
 "Operating profit": [
  "परिचालन लाभ",
  "Beneficio operativo"
 ],
 "Operating break-even": [
  "परिचालन संतुलन",
  "Equilibrio operativo"
 ],
 "Priority to investigate": [
  "जाँच की प्राथमिकता",
  "Prioridad de revisión"
 ],
 "Largest adverse contribution": [
  "सबसे बड़ा नकारात्मक योगदान",
  "Mayor contribución negativa"
 ],
 "Review sales volume and pricing before changing spending.": [
  "खर्च बदलने से पहले बिक्री की मात्रा और मूल्य की समीक्षा करें।",
  "Revisa el volumen de ventas y los precios antes de cambiar los gastos."
 ],
 "Review unit costs, supplier prices and product mix.": [
  "इकाई लागत, आपूर्तिकर्ता कीमतें और उत्पाद मिश्रण की समीक्षा करें।",
  "Revisa los costes unitarios, precios de proveedores y mezcla de productos."
 ],
 "Review recurring expenses and identify avoidable overhead.": [
  "नियमित खर्चों की समीक्षा करें और टाले जा सकने वाले खर्च पहचानें।",
  "Revisa los gastos recurrentes e identifica costes evitables."
 ],
 "Review direct costs and overhead before committing to additional spending.": [
  "अतिरिक्त खर्च करने से पहले प्रत्यक्ष लागत और अन्य खर्चों की समीक्षा करें।",
  "Revisa los costes directos y gastos generales antes de asumir gastos adicionales."
 ],
 "View all figures": [
  "सभी आंकड़े देखें",
  "Ver todas las cifras"
 ],
 "BUILD WITH US": [
  "हमारे साथ बनाएं",
  "CONSTRUYE CON NOSOTROS"
 ],
 "Share product feedback": [
  "उत्पाद पर प्रतिक्रिया दें",
  "Comparte tus comentarios"
 ],
 "Prepare an email draft for the founder. Nothing is sent automatically.": [
  "संस्थापक के लिए ईमेल का मसौदा बनाएं। कुछ भी स्वतः नहीं भेजा जाता।",
  "Prepara un borrador de correo para el fundador. No se envía nada automáticamente."
 ],
 "Feedback topic": [
  "प्रतिक्रिया का विषय",
  "Tema de los comentarios"
 ],
 "Onboarding": [
  "शुरुआत",
  "Incorporación"
 ],
 "Accessibility": [
  "सुगम्यता",
  "Accesibilidad"
 ],
 "Integration request": [
  "एकीकरण अनुरोध",
  "Solicitud de integración"
 ],
 "What could work better?": [
  "क्या बेहतर हो सकता है?",
  "¿Qué podría funcionar mejor?"
 ],
 "Describe the workflow or difficulty": [
  "कार्यप्रवाह या कठिनाई बताएं",
  "Describe el flujo de trabajo o la dificultad"
 ],
 "Prepare feedback draft": [
  "प्रतिक्रिया का मसौदा बनाएं",
  "Preparar borrador"
 ],
 "Review the draft before sending it from your email app.": [
  "अपने ईमेल ऐप से भेजने से पहले मसौदे की समीक्षा करें।",
  "Revisa el borrador antes de enviarlo desde tu aplicación de correo."
 ],
 "Open email draft": [
  "ईमेल मसौदा खोलें",
  "Abrir borrador de correo"
 ],
 "Save profile changes": [
  "प्रोफ़ाइल बदलाव सहेजें",
  "Guardar cambios del perfil"
 ],
 "Cancel editing": [
  "संपादन रद्द करें",
  "Cancelar edición"
 ],
 "Changing the currency or business model clears existing figures. This prevents reinterpreting amounts incorrectly.": [
  "मुद्रा या व्यवसाय मॉडल बदलने पर मौजूदा आंकड़े हटेंगे, ताकि राशियों का गलत अर्थ न निकले।",
  "Cambiar la moneda o el modelo de negocio elimina las cifras existentes para evitar interpretarlas incorrectamente."
 ],
 "Clear figures and continue": [
  "आंकड़े हटाकर आगे बढ़ें",
  "Borrar cifras y continuar"
 ],
 "Enter amounts using the selected currency’s supported decimal precision.": [
  "चुनी गई मुद्रा की समर्थित दशमलव सीमा में राशियाँ दर्ज करें।",
  "Introduce importes con la precisión decimal admitida por la moneda seleccionada."
 ],
 "Enter amounts in the selected currency; use whole units for JPY.": [
  "चुनी गई मुद्रा में राशियाँ दर्ज करें; JPY के लिए पूर्ण इकाइयाँ प्रयोग करें।",
  "Introduce importes en la moneda seleccionada; usa unidades enteras para JPY."
 ]
};
const guestTranslate=(text,language)=>guestTranslations[text]?.[language==='hi'?0:language==='es'?1:-1]||text;
if(typeof document!=='undefined'){
 const g=id=>document.getElementById(id);let report='',profile=null,language='en',translating=false,editing=false;
 const t=text=>guestTranslate(text,language),locale=()=>language==='hi'?'hi-IN':language==='es'?'es-ES':undefined;
 const staticText=[],walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let node;while(node=walker.nextNode()){const key=node.nodeValue.trim();if(Object.hasOwn(guestTranslations,key))staticText.push([node,node.nodeValue,key]);}
 const originalTitle=document.title,aria=[...document.querySelectorAll('[aria-label]')].map(el=>[el,el.getAttribute('aria-label')]);
 const placeholders=[...document.querySelectorAll('[placeholder]')].map(el=>[el,el.getAttribute('placeholder')]);
 const applyProfile=()=>{if(!profile)return;const tailored=guestPersonalize(profile),[focus,next]=guestIndustryFocus[profile.industry]||guestIndustryFocus.Other;
  g('guestTitle').textContent=profile.name;g('guestProfileSummary').textContent=[t(profile.industry),t(profile.size),t(profile.model),profile.currency,profile.description].filter(Boolean).join(' · ');
  g('guestFocus').textContent=t(focus);g('guestNext').textContent=t(next)+' '+t(profile.size==='Enterprise'?'Review results by department and reporting period.':profile.size==='Medium'?'Compare performance across teams or locations.':'Start with one consistent reporting period.');
  g('guestRevenueLabel').textContent=t(tailored.revenue);g('guestCostLabel').textContent=t(tailored.cost);
 };
 g('guestLanguage').addEventListener('change',()=>{const hadReport=!!report;language=g('guestLanguage').value;document.documentElement.lang=language;document.title=t(originalTitle);for(const [el,key] of aria)el.setAttribute('aria-label',t(key));for(const [n,original,key] of staticText)if(n.isConnected)n.nodeValue=original.replace(key,t(key));for(const [el,key] of placeholders)el.placeholder=t(key);g('guestLanguage').setAttribute('aria-label',t('Language'));applyProfile();updateEdit();if(hadReport){translating=true;try{g('guestForm').requestSubmit();}finally{translating=false;}}else reset();});
 g('pilotFeedbackForm').addEventListener('submit',event=>{event.preventDefault();const note=g('pilotNote').value.trim();if(!note){g('pilotNote').focus();return;}const body='Topic: '+g('pilotTopic').value+'\n\n'+note;g('pilotDraftText').textContent=body;g('pilotSend').href='mailto:krahul70248@gmail.com?subject='+encodeURIComponent('BizPilot AI product feedback')+'&body='+encodeURIComponent(body);g('pilotDraft').hidden=false;g('pilotSend').focus();});
 g('pilotFeedbackForm').addEventListener('input',()=>{g('pilotDraft').hidden=true;g('pilotDraftText').textContent='';g('pilotSend').href='mailto:krahul70248@gmail.com';});
 const reset=()=>{report='';g('guestExport').disabled=true;g('guestOutput').textContent=t('Enter your figures to calculate your own results.');};
 const profileFields={name:'guestName',industry:'guestIndustry',size:'guestSize',model:'guestModel',currency:'guestCurrency',description:'guestDescription'};
 const figuresPresent=()=>[...g('guestForm').querySelectorAll('input')].some(el=>el.value!=='');
 const basisChanged=()=>!!profile&&(profile.currency!==g('guestCurrency').value||profile.model!==g('guestModel').value);
 const updateEdit=()=>{g('guestProfileSubmit').textContent=t(editing?'Save profile changes':'Create my workspace');g('guestCancelEdit').hidden=!editing;const warned=editing&&basisChanged()&&figuresPresent();g('guestBasisWarning').hidden=!warned;g('guestResetConsent').required=warned;if(!warned)g('guestResetConsent').checked=false;};
 const showDashboard=()=>{editing=false;updateEdit();g('guestSetup').hidden=true;g('guestDashboard').hidden=false;g('guestTitle').setAttribute('tabindex','-1');g('guestTitle').focus();};
 g('guestProfile').addEventListener('input',updateEdit);
 g('guestProfile').addEventListener('submit',event=>{event.preventDefault();const name=g('guestName').value.trim();if(!name){g('guestName').focus();return;}
  const changed=basisChanged(),hasFigures=figuresPresent(),hadReport=!!report;if(changed&&hasFigures&&!g('guestResetConsent').checked){g('guestResetConsent').focus();return;}
  profile=Object.fromEntries(Object.entries(profileFields).map(([key,id])=>[key,g(id).value.trim()]));applyProfile();
  if(!editing||changed){g('guestForm').reset();reset();}else if(hadReport){translating=true;try{g('guestForm').requestSubmit();}finally{translating=false;}}
  showDashboard();
 });
 g('guestEdit').addEventListener('click',()=>{editing=true;updateEdit();g('guestDashboard').hidden=true;g('guestSetup').hidden=false;g('guestName').focus();});
 g('guestCancelEdit').addEventListener('click',()=>{for(const [key,id] of Object.entries(profileFields))g(id).value=profile[key];showDashboard();});
 g('guestForm').addEventListener('submit',event=>{
  event.preventDefault();const out=g('guestOutput');out.replaceChildren();report='';g('guestExport').disabled=true;
  try{
   const value=id=>g(id).value===''?null:Number(g(id).value),revenue=value('guestRevenue'),cost=value('guestCost'),expenses=value('guestExpenses'),cash=value('guestCash'),currency=profile.currency;
   if([revenue,cost,expenses].includes(null))throw Error('Enter revenue, direct costs and operating expenses.');
   const result=guestCalculation({revenue,cost,expenses,cash},currency),comparison=guestPeriodComparison({revenue,cost,expenses},{revenue:value('guestPreviousRevenue'),cost:value('guestPreviousCost'),expenses:value('guestPreviousExpenses')},currency),money=x=>new Intl.NumberFormat(locale(),{style:'currency',currency}).format(x);
   const priority=guestPriority(result,comparison,revenue),state=result.operating<0?'Operating loss':result.operating>0?'Operating profit':'Operating break-even';
   const summary=document.createElement('section');summary.className='guest-summary';summary.dataset.tone=result.operating<0?'loss':result.operating>0?'profit':'neutral';
   const heading=document.createElement('h3');heading.textContent=t(state);
   const headline=document.createElement('strong');headline.textContent=money(result.operating);
   const advice=document.createElement('div');advice.className='guest-advice';const adviceTitle=document.createElement('h3');adviceTitle.textContent=t('Priority to investigate');advice.append(adviceTitle);
   if(priority.label){const evidence=document.createElement('p');evidence.className='guest-evidence';evidence.textContent=t('Largest adverse contribution')+': '+t(priority.label)+' · '+money(priority.amount);advice.append(evidence);}
   const action=document.createElement('p');action.textContent=t(priority.action);advice.append(action);summary.append(heading,headline);out.append(summary,advice);
   const metrics=[['Revenue',money(revenue)],['Gross profit',money(result.gross)],['Operating result',money(result.operating)],['Gross margin',result.margin===null?'Not available':new Intl.NumberFormat(locale(),{minimumFractionDigits:2,maximumFractionDigits:2}).format(result.margin)+'%'],['Available cash',cash===null?'Not entered':money(cash)]];
   if(comparison){
    const signed=x=>(x>0?'+':'')+money(x);
    metrics.push(['Previous operating result',money(comparison.previousOperating)],['Operating result change',signed(comparison.operatingChange)],...comparison.contributions.map(([label,x])=>[label+' · effect on result',signed(x)]),['Gross margin change',comparison.marginChange===null?'Not available':(comparison.marginChange>0?'+':'')+new Intl.NumberFormat(locale(),{minimumFractionDigits:2,maximumFractionDigits:2}).format(comparison.marginChange)+' pp']);
   }
   for(const [label,value] of metrics){const row=document.createElement('div');row.className='guest-metric';if(comparison&&label==='Operating result change')row.dataset.tone=comparison.operatingChange<0?'loss':comparison.operatingChange>0?'profit':'neutral';const name=document.createElement('span');name.textContent=t(label);const number=document.createElement('strong');number.textContent=t(value);row.append(name,number);out.append(row);}
   const note=comparison?'Changes in revenue, direct costs and operating expenses reconcile to the change in operating result, before rounding. This comparison describes the entered amounts, not why they changed.':result.operating<0?'Operating costs exceed revenue. Review direct costs and overhead before committing to additional spending.':revenue===0?'Record revenue for a meaningful margin analysis.':'Compare this result with the next reporting period to measure progress.';
   const p=document.createElement('p');p.textContent=t(note);out.append(p);report=[t('BizPilot AI | Business analysis'),t('Business')+': '+profile.name,t('Industry')+': '+t(profile.industry),t('Business size')+': '+t(profile.size),t('Model')+': '+t(profile.model),t('Currency')+': '+currency,...metrics.map(([k,v])=>t(k)+': '+t(v)),t('Priority to investigate')+': '+t(priority.action),...(priority.label?[t('Largest adverse contribution')+': '+t(priority.label)+' · '+money(priority.amount)]:[]),t(note),t('Indicative result based on entered figures; not audited.')].join('\n');g('guestExport').disabled=false;if(!translating&&window.matchMedia('(max-width:740px)').matches){const resultHeading=g('guestResultHeading');resultHeading.focus();}
  }catch(error){out.textContent=t(error.message);}
 });
 g('guestForm').addEventListener('input',()=>{report='';g('guestExport').disabled=true;g('guestOutput').textContent=t('Figures changed. Analyze again to refresh results.');});
 g('guestExport').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([report],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='bizpilot-analysis.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
}
if(typeof module!=='undefined')module.exports={guestCalculation,guestPersonalize,guestPeriodComparison,guestTranslate,guestPriority};
