// Original teaching notes. Sources are further reading, not copied textbook passages.
// Each lesson has a stable anchor, spatial learning task and two explained questions.
export const lessons = [];
function add(subject, id, title, sections, model, activity, questions, source) {
  // Stable answer positions keep reloads predictable without making the first option a clue.
  questions = questions.map((question,index) => {
    const shift = ([...id].reduce((sum,c)=>sum+c.charCodeAt(0),0)+index) % question.options.length;
    return {...question, options: question.options.slice(shift).concat(question.options.slice(0,shift)),
      answer: (question.answer-shift+question.options.length)%question.options.length};
  });
  lessons.push({subject, id:'soma-'+id, title, sections, model, activity, questions, source});
}
const bio = path => ['OpenStax Biology 2e', 'https://openstax.org/books/biology-2e/pages/'+path];
const chem = path => ['OpenStax Chemistry 2e', 'https://openstax.org/books/chemistry-2e/pages/'+path];
const phys = path => ['OpenStax College Physics 2e', 'https://openstax.org/books/college-physics-2e/pages/'+path];
const q = (prompt, options, answer, explanation) => ({prompt,options,answer,explanation});

add('biology','membranes','Membranes, diffusion and osmosis',[
 ['Structure and mechanism','A phospholipid bilayer has water-attracting heads facing the fluid on each side and water-avoiding tails facing inward. Small nonpolar molecules can cross the lipid region; many ions and polar molecules require membrane proteins. Selective permeability is a property of the membrane, not a decision made by a molecule.'],
 ['Following a gradient','Diffusion is the net spreading of particles down a concentration gradient. At equilibrium, particles keep moving randomly even though there is no net movement. Facilitated diffusion uses channels or carriers but remains passive. Active transport couples movement to an energy source and can move a substance against its electrochemical gradient.'],
 ['Worked comparison','Osmosis is net water movement across a selectively permeable membrane. If the outside contains more effectively nonpenetrating solute, an animal cell tends to lose water and shrink. A plant cell wall limits expansion when water enters. Tonicity depends on solute permeability; it is not simply a count of every dissolved particle.']
], 'A cutaway bilayer with channels and arrows showing water and solute movement', 'Sketch a cell in dilute and concentrated solutions. Label which particles can cross, predict net water movement, and explain why random movement continues at equilibrium.',[
 q('A channel carries ions down their gradient without consuming ATP. What is this?', ['Active transport','Facilitated diffusion','Cell division'],1,'The protein provides a route; the gradient supplies the direction of net passive movement.'),
 q('At diffusion equilibrium, particles…',['Stop moving','Move only one way','Continue moving with no net concentration change'],2,'Equilibrium is dynamic: movement continues in both directions.')
],bio('5-2-passive-transport'));

add('biology','respiration','Cellular respiration and energy transfer',[
 ['Energy accounting','Cellular respiration transfers some chemical energy from fuel into ATP. ATP hydrolysis can be coupled to cellular work. Cells do not create energy, and ATP is not a long-term store equivalent to body fat. In aerobic respiration, oxygen accepts electrons at the end of the electron transport chain.'],
 ['Compartments and sequence','In eukaryotes, glycolysis occurs in the cytosol and splits glucose into pyruvate while producing a small net ATP yield and reduced electron carriers. Pyruvate processing and the citric acid cycle take place mainly in the mitochondrial matrix. The electron transport chain and ATP synthase sit in the inner mitochondrial membrane.'],
 ['A spatial explanation','Electron transfer helps establish a proton gradient across the inner membrane. Protons flowing through ATP synthase drive ATP synthesis. Mitochondrial folds provide membrane area. Fermentation regenerates NAD+ so glycolysis can continue when the usual respiratory pathway cannot keep up; fermentation itself adds no ATP beyond glycolysis. Total ATP yield varies with cell conditions.']
], 'A mitochondrion cutaway showing matrix, cristae, proton gradient and ATP synthase', 'Trace carbon from glucose to carbon dioxide separately from the path of electrons to oxygen. Explain why these are related but different stories.',[
 q('Where is the electron transport chain in a typical eukaryotic cell?',['Inner mitochondrial membrane','Nucleus','Outer cell wall'],0,'The inner membrane separates compartments needed for the proton gradient.'),
 q('What is a major role of fermentation?',['Produce oxygen','Regenerate NAD+','Copy chromosomes'],1,'Regenerating NAD+ allows glycolysis to continue.')
],bio('7-4-oxidative-phosphorylation'));

add('biology','photosynthesis','Photosynthesis: light, carbon and leaf structure',[
 ['Two linked processes','Photosynthesis converts light energy into chemical energy. Light-dependent reactions in thylakoid membranes produce ATP and NADPH; the Calvin cycle uses them to help fix carbon dioxide into organic molecules in the stroma. The cycle does not directly require light, but depends on products of the light reactions.'],
 ['Matter and movement','Water supplies electrons to photosystem II and oxygen is released from water splitting. Carbon in new sugars comes from carbon dioxide, not from soil minerals. Gas exchange through stomata links carbon uptake to water loss. Leaf air spaces and moist internal surfaces shorten diffusion paths.'],
 ['Interpreting an investigation','Measure how oxygen production changes with light intensity while controlling temperature, plant amount and carbon availability. A plateau suggests another factor is limiting. Bubble counts are an imperfect proxy because bubbles vary in volume and some oxygen dissolves. Compare repeated trials and report uncertainty rather than treating every bubble as equal.']
], 'A leaf cross-section and chloroplast with thylakoid and stroma labels', 'Draw separate arrows for carbon dioxide, water, oxygen and energy. Identify one measurement that could test a claim about a limiting factor.',[
 q('The carbon in plant sugars mainly comes from…',['Carbon dioxide','Oxygen gas','Soil sand'],0,'Carbon fixation incorporates carbon from atmospheric or dissolved CO2.'),
 q('Where do the light-dependent reactions occur?',['Stroma only','Thylakoid membranes','Cell nucleus'],1,'Photosystems and electron carriers are arranged in the thylakoid membrane.')
],bio('8-2-the-light-dependent-reactions-of-photosynthesis'));

add('biology','meiosis','Meiosis, variation and inheritance',[
 ['Chromosomes and copies','A diploid cell contains homologous chromosome pairs, with one member of each pair inherited from each parent. Before meiosis, DNA replication produces sister chromatids. Replication changes DNA amount without immediately changing the number of chromosome sets. Homologues carry the same categories of genes but can carry different alleles.'],
 ['Two divisions','During meiosis I, homologous chromosomes pair and then separate. Crossing over between nonsister chromatids can exchange corresponding DNA segments. Independent orientation of homologous pairs contributes to variation. During meiosis II, sister chromatids separate. The usual result is haploid products rather than genetically identical diploid copies.'],
 ['Applying probability','For an Aa × Aa cross under a simple Mendelian model, each parent contributes A or a with equal probability. The expected genotype ratio is 1 AA : 2 Aa : 1 aa. A small family need not match this exactly. Dominance describes the heterozygous phenotype; it does not mean an allele is common, stronger or more beneficial.']
], 'Paired chromosomes with crossing over and a two-division meiosis sequence', 'Use four colored strips as two homologous pairs. Track chromosome sets and chromatids through replication, meiosis I and meiosis II.',[
 q('What normally separates in meiosis I?',['Sister chromatids','Homologous chromosomes','Amino acids'],1,'Reduction of chromosome sets occurs when homologues move apart.'),
 q('In Aa × Aa, what is the probability of aa?',['1/4','1/2','All offspring'],0,'Each parent has a 1/2 chance of contributing a; 1/2 × 1/2 = 1/4.')
],bio('11-1-the-process-of-meiosis'));

add('biology','circulation','Heart, lungs and double circulation',[
 ['Routes through the body','The right side of the heart sends blood to the lungs; the left side sends blood through systemic circulation. Atria receive blood and ventricles pump it out. Valves respond to pressure differences and reduce backflow. The septum separates the right and left sides.'],
 ['Structure supports function','The left ventricle has a thicker muscular wall because systemic circulation requires greater pressure than pulmonary circulation. Arteries carry blood away from the heart and veins return it; oxygen content does not define these vessel types. Capillaries have thin exchange surfaces and a large combined cross-sectional area.'],
 ['Linking lungs and tissues','At the lungs, oxygen diffuses into blood and carbon dioxide diffuses out down partial-pressure gradients. Hemoglobin carries most oxygen. Tissue cells consume oxygen during aerobic metabolism and produce carbon dioxide. Trace a complete circuit rather than treating the heart, lungs and body as three disconnected diagrams.']
], 'A four-chamber heart connected to pulmonary and systemic vessel loops', 'Trace a red blood cell from the vena cava through both circuits back to the same point. Include the pulmonary artery and pulmonary veins.',[
 q('Which vessel carries blood from the heart to the lungs?',['Pulmonary vein','Pulmonary artery','Aorta'],1,'An artery is defined by flow away from the heart, even when its blood is relatively low in oxygen.'),
 q('Why is the left ventricular wall thicker?',['It pumps at higher pressure into systemic circulation','It receives air directly','It contains more valves'],0,'It supplies the higher-resistance systemic circuit.')
],bio('40-3-mammalian-heart-and-blood-vessels'));

add('biology','neurons','Neurons, synapses and reflex pathways',[
 ['An electrical signal','A neuron maintains ion gradients across its membrane. A sufficiently strong local depolarization can initiate an action potential through voltage-gated ion channels. The signal is regenerated along the axon; it is not a packet of electrons traveling from the brain to a muscle like current through a metal wire.'],
 ['Insulation and communication','Myelin helps action potentials propagate rapidly between nodes. At many synapses, an arriving action potential opens calcium channels and triggers neurotransmitter release. Transmitter diffuses across a narrow gap and binds receptors on the next cell. Responses may increase or decrease the probability of a new action potential.'],
 ['A useful circuit','A withdrawal reflex can involve a sensory neuron, spinal interneurons and motor neurons. The brain can receive information while spinal circuits coordinate a rapid response. Reflexes are not necessarily disconnected from brain influence. Distinguish a receptor that detects a stimulus from an effector, such as a muscle, that produces a response.']
], 'A labeled neuron and an enlarged synapse connected to a reflex arc', 'Map a withdrawal response from skin receptor to spinal cord to muscle. Use different arrow styles for electrical propagation and chemical transmission.',[
 q('Across a typical chemical synapse, the signal is carried by…',['Neurotransmitter molecules','Red blood cells','Bone cells'],0,'Released transmitter binds receptors on the receiving cell.'),
 q('The muscle in a reflex pathway is the…',['Receptor','Effector','Sensory neuron'],1,'An effector carries out the response.')
],bio('35-2-how-neurons-communicate'));

add('biology','kidneys','Kidneys, nephrons and water balance',[
 ['Filtration is only the beginning','Blood pressure drives water and small dissolved substances into a nephron at the renal corpuscle. Cells and most large proteins normally remain in the blood. Filtrate initially includes useful solutes, so filtration alone cannot explain urine composition.'],
 ['Recovering and adjusting','Tubules selectively reabsorb water and useful substances into nearby blood and secrete some substances into the tubule. The loop of Henle and surrounding tissues help establish a concentration gradient in the kidney medulla. Water permeability differs along the nephron.'],
 ['Feedback and homeostasis','Antidiuretic hormone increases water permeability in collecting ducts, allowing more water to return to the body when appropriate. Less water in urine can make it more concentrated. The kidneys also contribute to ion balance and acid-base regulation. Excretion removes metabolic wastes; egestion removes undigested food and is a different process.']
], 'A kidney cutaway and enlarged nephron with a loop and collecting duct', 'Follow water from blood to filtrate, then show possible reabsorption. Explain why glucose in initial filtrate is not the same as glucose in final urine.',[
 q('Most filtered glucose normally…',['Remains permanently in urine','Is selectively reabsorbed','Becomes a blood cell'],1,'Useful solutes are recovered along the tubule.'),
 q('ADH can reduce water loss by increasing…',['Collecting-duct water permeability','The number of kidneys','Red cell size'],0,'Increased permeability allows more water to be reabsorbed along the osmotic gradient.')
],bio('41-2-the-kidneys-and-osmoregulatory-organs'));

add('biology','food-webs','Food webs, nutrient cycles and ecological evidence',[
 ['Energy and matter','Producers convert energy into chemical forms used by food webs. Consumers obtain matter and energy from other organisms. Decomposers break down organic material and return nutrients to environmental pools. Matter cycles; energy flows through and is eventually dissipated as heat.'],
 ['Connected populations','A food web represents multiple feeding links, not a single ladder. Removing a predator can alter prey populations and vegetation, but the outcome depends on other species and environmental conditions. Biomass and energy available at higher trophic levels are usually lower because organisms use energy for metabolism and not all material is eaten or assimilated.'],
 ['Sampling fairly','Quadrats estimate abundance in a sampled area; transects reveal changes along a gradient. Random or systematic sampling reduces some biases, but the design must match the question. Correlation between two populations does not establish predation as the cause. Consider season, habitat, sample size and measurement uncertainty.']
], 'A layered ecosystem food web with carbon stores and energy-flow arrows', 'Construct a food web with at least two possible routes from a producer to a predator. Predict two competing explanations for a decline in the predator.',[
 q('Which statement best distinguishes energy from nutrients?',['Both are created by predators','Energy flows while nutrients cycle','Neither enters organisms'],1,'Energy is transferred and dissipated, while atoms can be reused through biogeochemical cycles.'),
 q('Why use several randomly placed quadrats?',['To reduce location-selection bias','To guarantee a desired result','To measure every organism on Earth'],0,'Replication and fair placement improve an estimate; they do not remove all uncertainty.')
],bio('46-2-energy-flow-through-ecosystems'));

add('chemistry','atomic-structure','Atoms, isotopes and electron structure',[
 ['Particles and identity','Protons and neutrons occupy a very small nucleus; electrons occupy quantum states around it. Atomic number counts protons and determines the element. Mass number counts protons plus neutrons in a particular isotope. An ion differs in electron number, whereas isotopes of an element differ in neutron number.'],
 ['Models and their limits','Shell diagrams organize electrons by energy level but do not show literal circular tracks. Orbitals describe probability distributions. Much of an atom is not occupied by its tiny nucleus, yet atoms do not behave like miniature solar systems. A model should state whether it represents size, energy, charge or probability.'],
 ['Worked example','A sodium-23 atom has 11 protons, 12 neutrons and 11 electrons. A sodium ion Na+ still has 11 protons and 12 neutrons but has 10 electrons. Relative atomic mass on a periodic table is an abundance-weighted average of isotopic masses, so it need not be an integer.']
], 'An atom with a magnified nucleus and switchable shell and orbital representations', 'Compare two isotopes and an ion of the same element. Mark what changes and what remains fixed; explain why model particle sizes are not to scale.',[
 q('Which change creates a different element?',['Changing neutron number','Changing proton number','Removing one electron'],1,'The number of protons defines the element.'),
 q('How many electrons does Na+ have if sodium has atomic number 11?',['12','11','10'],2,'A +1 ion has lost one electron from the neutral atom.')
],chem('2-3-atomic-structure-and-symbolism'));

add('chemistry','ionic-lattices','Ionic bonding and crystal lattices',[
 ['Electrostatic attraction','An ionic solid consists of oppositely charged ions arranged in a repeating three-dimensional lattice. Electron transfer can explain how ions form from atoms, but the bond is the electrostatic attraction between ions. Sodium chloride does not consist of isolated NaCl molecules in its solid crystal.'],
 ['Structure and properties','Strong attractions throughout a lattice account for many ionic solids having high melting temperatures. A displaced layer can bring like charges beside each other, making the crystal brittle. Electrical conduction needs mobile charge carriers: ions are fixed in a solid lattice but can move in a melt or an aqueous solution.'],
 ['Formula and evidence','An ionic formula expresses the simplest charge-balanced ratio. Mg2+ requires two Cl− ions, giving MgCl2. Solubility varies because separating ions from a lattice competes with interactions between ions and solvent. Do not assume every ionic compound dissolves in water, or that dissolved ions disappear chemically.']
], 'A sodium chloride lattice with alternating ions and a movable fracture plane', 'Build a charge-balanced lattice sketch. Compare the positions and mobility of ions in solid, molten and dissolved forms.',[
 q('Why does molten sodium chloride conduct electricity?',['Its ions can move','It becomes a metal','Its protons leave their nuclei'],0,'Mobile ions carry charge through the melt.'),
 q('What is the formula formed from Mg2+ and Cl−?',['MgCl','Mg2Cl','MgCl2'],2,'Two chloride ions balance one magnesium ion.')
],chem('7-1-ionic-bonding'));

add('chemistry','molecular-shape','Covalent bonds, molecular shape and polarity',[
 ['From a drawing to space','A covalent bond involves shared electron density between nuclei. A Lewis diagram records bonding and lone pairs but flattens a three-dimensional structure. In VSEPR reasoning, electron-density regions around a central atom arrange to reduce repulsion; a multiple bond counts as one region for this geometry.'],
 ['Comparing molecules','Methane has four bonding regions and an approximately tetrahedral shape, with bond angles near 109.5°. Water has two bonds and two lone pairs around oxygen and a bent molecular shape. Carbon dioxide has two regions around carbon and is linear. Electron-domain geometry and molecular shape are related but not always named alike.'],
 ['Polarity is directional','A polar bond has unequal electron sharing. Molecular polarity depends on both the bonds and their spatial arrangement. In linear CO2, equal bond dipoles cancel; in bent water they do not. Ball-and-stick colors and sticks are conventions, not literal atom colors or solid rods.']
], 'Rotatable methane, water and carbon dioxide models with bond angles and dipole arrows', 'Compare CO2 and water by adding bond dipole arrows. Explain why polar bonds do not guarantee a polar molecule.',[
 q('Why is water polar?',['It is linear','Its bent shape prevents bond dipoles cancelling','It has no covalent bonds'],1,'The vector sum of its bond dipoles is nonzero.'),
 q('How many electron-density regions surround carbon in CO2?',['Two','Four','Six'],0,'Each double bond counts as one region in VSEPR reasoning.')
],chem('7-6-molecular-structure-and-polarity'));

add('chemistry','moles','Moles, equations and stoichiometry',[
 ['Counting chemical entities','A mole contains exactly 6.02214076 × 10^23 specified entities. State whether those entities are atoms, molecules, ions or formula units. Molar mass connects measured mass to amount of substance: n = m/M when the units are consistent.'],
 ['Balancing conserves atoms','In 2H2 + O2 → 2H2O, the coefficients describe entity or mole ratios. They do not state equal masses of reactants. Balance equations by changing coefficients, never by altering subscripts within a substance. In ordinary chemical reactions, atoms are rearranged rather than created.'],
 ['Limiting reactant example','Mix 3 mol H2 with 1 mol O2. One mole of O2 requires 2 mol H2 and produces 2 mol H2O, leaving 1 mol H2. Oxygen is limiting. A theoretical yield assumes complete reaction along the chosen pathway; a measured yield may be smaller because of losses, incomplete reaction or competing processes.']
], 'A particle-level reaction display with counted hydrogen, oxygen and water molecules', 'Draw the before-and-after particles for the worked example and account for every atom, including excess reactant.',[
 q('For 3 mol H2 plus 1 mol O2, which reactant limits water formation?',['Hydrogen','Oxygen','Neither'],1,'The oxygen consumes only 2 of the 3 mol of hydrogen.'),
 q('How do you balance an equation correctly?',['Change formula subscripts','Change reaction coefficients','Remove unmatched atoms'],1,'Coefficients change amounts without changing chemical identities.')
],chem('4-3-reaction-stoichiometry'));

add('chemistry','acids-buffers','Acids, bases, pH and neutralisation',[
 ['Proton transfer','A Brønsted–Lowry acid donates a proton and a base accepts one. A conjugate acid-base pair differs by a proton. In water, acid-base equilibria involve hydronium and hydroxide ions. Strong describes extensive ionisation under the stated conditions; concentrated describes amount per volume.'],
 ['Reading the logarithmic scale','For introductory dilute aqueous solutions, pH is approximately −log10[H3O+]. A change from pH 3 to pH 2 corresponds to about ten times the hydronium concentration, not twice. Neutral pH depends on temperature; pH 7 is neutral for pure water near 25°C.'],
 ['Applications and limits','Acid-base titration estimates an unknown amount by measuring a reacting volume. An indicator changes color over a pH range, so it must suit the expected endpoint. Buffers contain a weak acid and conjugate base, or the corresponding base system, and resist modest pH changes; they do not prevent all change indefinitely.']
], 'A titration setup and particle view of weak-acid/conjugate-base equilibrium', 'Compare a strong dilute acid with a weak concentrated acid. Explain why the words strong and concentrated answer different questions.',[
 q('A solution changes from pH 4 to pH 3. Hydronium concentration becomes approximately…',['Ten times greater','Twice as great','Ten times smaller'],0,'A one-unit pH decrease corresponds to a tenfold concentration increase in the introductory approximation.'),
 q('Which statement describes a buffer accurately?',['It cannot change pH','It resists limited additions of acid or base','It contains no ions'],1,'A buffer has finite capacity and can be overwhelmed.')
],chem('14-2-ph-and-poh'));

add('chemistry','equilibrium','Rates, catalysts and dynamic equilibrium',[
 ['Rates and collisions','Reaction rate measures change in amount or concentration per time. Temperature, concentration, surface area and catalysts can affect rate by altering collisions or reaction pathways. A catalyst offers an alternative mechanism with a lower activation barrier and is regenerated overall.'],
 ['Dynamic does not mean stopped','In a closed reversible system at equilibrium, forward and reverse rates are equal, while reactant and product concentrations remain constant. Equal rates do not require equal concentrations. The equilibrium constant relates activities, approximated by suitable concentration expressions in elementary examples.'],
 ['Disturbing a system','Changing concentration, pressure or temperature can shift the equilibrium composition. A catalyst speeds the approach to equilibrium in both directions but does not change the equilibrium constant at a fixed temperature. Increasing temperature may increase rate while reducing equilibrium product yield for an exothermic forward reaction. Keep rate and yield distinct.']
], 'An energy profile with catalysed and uncatalysed paths plus a reversible particle chamber', 'Draw concentration and rate graphs approaching equilibrium. Show how they differ after a catalyst is added at unchanged temperature.',[
 q('At equilibrium, forward and reverse reaction rates are…',['Zero','Equal','Always increasing'],1,'Both reactions continue at the same rate.'),
 q('At fixed temperature, a catalyst changes…',['The speed of reaching equilibrium','The equilibrium constant','The total number of atoms'],0,'It changes kinetics rather than the equilibrium composition.')
],chem('13-1-chemical-equilibria'));

add('chemistry','organic-isomers','Carbon structures, isomers and polymers',[
 ['A versatile element','Carbon commonly forms four covalent bonds and can make chains, branches and rings. Functional groups, such as hydroxyl and carboxyl groups, help explain characteristic chemical behavior. A molecular formula gives atom counts but does not uniquely specify connectivity or spatial arrangement.'],
 ['Same formula, different structures','Structural isomers have the same molecular formula but different connectivity. Stereoisomers have the same connectivity but different spatial arrangements. A carbon attached to four different groups can be a chiral center; mirror-image arrangements may interact differently with biological receptors.'],
 ['Building large molecules','Polymers contain repeating structural units. Addition polymerisation of alkenes connects monomers by opening double bonds; condensation processes can release small molecules while linking units. Material properties depend on chain length, branching, intermolecular forces and cross-linking, not just the presence of carbon.']
], 'Rotatable structural isomers, a chiral center and a linked polymer chain', 'Make two different connected structures with formula C4H10. Then explain why rotating one structure in space does not turn it into the other.',[
 q('Structural isomers differ in…',['Atomic number','Connectivity','The definition of a mole'],1,'Their atoms are joined in different patterns despite the same molecular formula.'),
 q('A typical carbon chiral center is attached to…',['Four identical groups','Two groups only','Four different groups'],2,'Four different substituents can yield nonsuperimposable mirror images.')
],chem('20-1-hydrocarbons'));

add('chemistry','electrochemistry','Redox, cells and electrolysis',[
 ['Tracking electrons','Oxidation is loss of electrons and reduction is gain. They occur together: an oxidising agent accepts electrons and is reduced, while a reducing agent donates electrons and is oxidised. Oxidation numbers are bookkeeping tools and need not represent actual isolated ionic charges in covalent molecules.'],
 ['Spatial separation','A galvanic cell separates coupled half-reactions so electrons travel through an external circuit. Oxidation occurs at the anode and reduction at the cathode. A salt bridge permits ionic movement that maintains charge balance; electrons do not cross the salt bridge.'],
 ['Electrical input and output','A galvanic cell converts chemical free energy into electrical work; electrolysis uses external electrical input to drive a nonspontaneous reaction. Anode and cathode names follow the reactions, so their signs differ between galvanic and electrolytic cells. In aqueous electrolysis, water and dissolved species may compete at electrodes.']
], 'A two-half-cell apparatus with electron flow and a salt bridge', 'Annotate a zinc-copper cell with oxidation, reduction, electron movement and ionic movement. Explain why breaking either path stops sustained current.',[
 q('Oxidation occurs at the…',['Anode','Cathode','Salt bridge only'],0,'The anode is defined as the site of oxidation in both cell types.'),
 q('What is the salt bridge mainly for?',['Carrying electrons between metals','Maintaining ionic charge balance','Producing extra atoms'],1,'Ions move through it to balance charge as electrode reactions proceed.')
],chem('17-2-galvanic-cells'));

add('physics','forces','Forces, free-body diagrams and Newton’s laws',[
 ['Choose a system','A free-body diagram represents external forces acting on one selected object or system. Draw weight, contact forces, tension and friction where relevant. Do not draw velocity as if it were a force. Forces are vectors; balanced forces mean zero acceleration, not necessarily zero velocity.'],
 ['Calculate and interpret','For constant mass in an inertial frame, resultant force F = ma. A 2 kg trolley acted on by a 6 N resultant accelerates at 3 m/s². If opposing friction is already included in that resultant, do not subtract it again. Mass measures inertia; weight is gravitational force.'],
 ['Interaction pairs','Newton’s third-law forces act on different objects and therefore do not cancel on one object’s free-body diagram. When you push a wall, it pushes you back with an equal and opposite force. Whether either object accelerates depends on all forces acting on that object.']
], 'A trolley with switchable force vectors and separate free-body diagrams', 'Draw diagrams for a book resting on a table and a trolley moving steadily. Name the other object responsible for each force.',[
 q('An object moves in a straight line at constant speed. Its resultant force is…',['Zero','In the direction of travel','Always its weight'],0,'Constant velocity means zero acceleration.'),
 q('A 4 kg mass experiences a resultant 12 N force. Its acceleration is…',['48 m/s²','3 m/s²','0.33 m/s²'],1,'a = F/m = 12/4 = 3 m/s².')
],phys('4-3-newtons-second-law-of-motion-concept-of-a-system'));

add('physics','moments','Moments, levers and stability',[
 ['Turning effects','The moment of a force about a pivot equals force multiplied by the perpendicular distance from pivot to the force’s line of action. The distance is not necessarily the length of the lever. A force directed through the pivot produces no moment about that pivot.'],
 ['Equilibrium conditions','A rigid object in static equilibrium has both zero resultant force and zero resultant moment. A 10 N force acting 0.6 m from a pivot produces a 6 N m moment; a 20 N force at 0.3 m can oppose it. The pivot reaction also matters for force balance.'],
 ['Stability in three dimensions','An object tends to topple when the vertical line through its center of mass falls outside its support base. A wider base and lower center of mass often improve stability. Real structures also depend on friction, material strength and how loads move; equilibrium alone does not guarantee structural safety.']
], 'A lever with adjustable forces and a block tilting over its support base', 'Compare pushing a door near its hinge and near its handle using the same force. Keep the force direction specified.',[
 q('A 5 N force acts perpendicular to a lever 0.4 m from its pivot. Its moment is…',['2 N m','12.5 N m','0 N m'],0,'Moment = 5 × 0.4 = 2 N m.'),
 q('Which distance belongs in the moment calculation?',['Any edge length','Perpendicular distance to the force line','The object’s height only'],1,'The perpendicular moment arm determines the turning effect.')
],phys('9-2-the-second-condition-for-equilibrium'));

add('physics','energy','Work, energy, power and efficiency',[
 ['Transfers and stores','Work transfers energy when a force acts through a displacement. For constant force, W = Fd cos θ. Kinetic energy is ½mv². Near Earth’s surface, gravitational potential-energy change is approximately mgΔh. Energy accounting requires a defined system and reference level.'],
 ['A worked lift','Lifting 2 kg vertically by 3 m at steady speed transfers about 58.8 J of gravitational potential energy when g = 9.8 m/s². Doing this in 4 s gives an average useful power of 14.7 W. Taking longer reduces power, not the required ideal energy change.'],
 ['Real machines','Efficiency is useful output energy divided by total input energy, or the corresponding power ratio over the same interval. A 60% efficient device receiving 100 J provides 60 J of useful output. The rest is transferred in less useful forms; it has not vanished. Friction converts mechanical energy into internal energy.']
], 'An energy-transfer diagram beside a lifting mechanism with height and force labels', 'Compare two machines that lift the same load to the same height in different times. Separate energy, power and efficiency in your explanation.',[
 q('Doubling speed makes kinetic energy…',['Double','Four times as large','Half as large'],1,'Kinetic energy depends on speed squared.'),
 q('A machine provides 80 J useful output from 100 J input. Efficiency is…',['20%','125%','80%'],2,'Useful/input × 100% = 80%.')
],phys('7-6-conservation-of-energy'));

add('physics','circuits','Circuits, resistance and electrical measurements',[
 ['Charge and energy','Current is rate of charge flow, I = Q/t. Potential difference is energy transferred per charge, V = W/Q. Charge is not used up by a lamp; energy is transferred. A complete conducting path is needed for a sustained current.'],
 ['Series and parallel','Series components carry the same current and their potential differences add. Parallel branches share the same potential difference, while branch currents add at a junction. For an ohmic resistor at constant physical conditions, V = IR. Resistance can change with temperature.'],
 ['Measurements and examples','An ammeter is connected in series; a voltmeter is connected across a component. A 6 V supply across a 3 Ω resistor gives 2 A and 12 W using P = VI. A circuit model represents electrical connections rather than the actual physical spacing of wires. Use low-voltage classroom equipment for practical work.']
], 'A circuit with switchable series and parallel branches and meter positions', 'Trace charge flow through two parallel branches. Explain why adding a branch need not reduce the voltage across an existing branch.',[
 q('How is a voltmeter connected?',['In parallel with the component','Only in series','Across an open room'],0,'It compares electric potential at two points.'),
 q('A 12 V supply is connected across a 6 Ω ohmic resistor. Current is…',['72 A','2 A','0.5 A'],1,'I = V/R = 12/6 = 2 A.')
],phys('21-1-resistors-in-series-and-parallel'));

add('physics','induction','Magnetic fields, motors and induction',[
 ['Fields in space','A magnetic field assigns a direction and strength around magnets and currents. Field lines are a representation, not physical threads. Around a straight current-carrying conductor, the field forms circles. A coil concentrates the field and can act as an electromagnet.'],
 ['Motor and generator effects','A current-carrying conductor can experience a force in a magnetic field; this is central to motors. Electromagnetic induction occurs when magnetic flux through a circuit changes. Relative motion is one way to change flux, but changing current in a nearby coil can do so without mechanical motion.'],
 ['Direction and energy','Lenz’s law states that the induced effect opposes the change producing it. This is consistent with energy conservation, not a claim that induction prevents all motion. A transformer uses changing flux to induce a voltage in a second coil and does not operate steadily from an unchanging direct current.']
], 'A coil and magnet with flux arrows, plus a motor and transformer cutaway', 'Predict the effects of moving a magnet into, holding it within, and withdrawing it from a coil. State which quantity is changing.',[
 q('A magnet is held motionless inside a stationary coil. A sustained induced emf requires…',['A continuing change in magnetic flux','Only the magnet’s presence','No field at all'],0,'Induction depends on changing flux, not simply on having a field.'),
 q('Which device primarily converts electrical energy into mechanical motion?',['Motor','Thermometer','Voltmeter'],0,'A motor uses forces on currents to produce motion.')
],phys('23-1-induced-emf-and-magnetic-flux'));

add('physics','waves','Waves, sound and superposition',[
 ['A traveling disturbance','A wave transfers energy without requiring matter to travel with the wave over the full distance. In a transverse wave, local oscillation is perpendicular to propagation; in a longitudinal wave it is parallel. Sound in air is a longitudinal pressure disturbance and needs a material medium.'],
 ['Quantities and calculation','Wave speed v = fλ. A sound wave at 500 Hz traveling at 340 m/s has wavelength 0.68 m. Frequency counts oscillations per second and period is its reciprocal. Greater sound-wave amplitude is associated with greater intensity; frequency is a major contributor to perceived pitch.'],
 ['Combining waves','Where waves overlap, displacements add by superposition in the linear approximation. Interference can reinforce or cancel locally. A standing wave has nodes and antinodes due to interference of oppositely traveling waves. The wave pattern’s nodes are not evidence that every particle in the medium is stationary.']
], 'Linked transverse and longitudinal wave displays with adjustable amplitude and frequency', 'Mark one particle and follow its motion while tracking a crest or compression separately. Explain the difference between particle motion and propagation.',[
 q('For constant wave speed, increasing frequency makes wavelength…',['Longer','Shorter','Unchanged in every case'],1,'λ = v/f, so the wavelength decreases.'),
 q('Sound cannot travel through an ideal vacuum because…',['There is no material medium','It has no frequency','All waves need air specifically'],0,'Sound needs particles to transmit mechanical disturbances; light does not.')
],phys('16-9-waves'));

add('physics','optics','Light, lenses and image formation',[
 ['Rays as a model','A ray diagram shows selected directions of light propagation. At a boundary, refraction occurs when light changes speed, except that normal incidence need not change direction. A ray entering a medium with greater refractive index bends toward the normal. Frequency remains fixed across a stationary boundary.'],
 ['Converging lenses','Parallel rays close to the principal axis converge near a convex lens’s focal point. An object beyond the focal length can form a real image on a screen; an object within the focal length forms a virtual magnified image for a simple magnifier. A virtual image is traced by extending rays backward, not by actual light meeting behind the lens.'],
 ['Spatial reasoning','For a thin lens, 1/f = 1/do + 1/di with a consistent sign convention. Different diagrams can use different conventions, so define yours. The eye and camera form real images, but focusing mechanisms differ. Never look at the Sun through a lens or optical viewer.']
], 'A movable object, convex lens and screen with principal rays', 'Move an object from beyond twice the focal length to within the focal length. Predict image orientation, location and whether a screen can capture it.',[
 q('A real image can usually be…',['Projected onto a screen','Seen only by imaginary rays','Formed only by flat mirrors'],0,'Light actually converges at a real image.'),
 q('At a stationary refracting boundary, light’s frequency…',['Remains the same','Always doubles','Becomes zero'],0,'Speed and wavelength can change while frequency remains continuous across the boundary.')
],phys('25-6-image-formation-by-lenses'));

add('physics','thermal','Thermal energy, heat transfer and gas behavior',[
 ['Temperature and energy','Temperature relates to particle energy distribution, while internal energy includes microscopic kinetic and potential contributions. Heat is energy transferred because of a temperature difference; it is not a substance contained inside an object. Two objects at the same temperature can have very different internal energies.'],
 ['Ways to transfer energy','Conduction transfers energy through interactions within matter, convection involves bulk movement of fluid, and thermal radiation transfers energy electromagnetically. Radiation does not require air. Insulation reduces transfer rates; it does not generate warmth by itself.'],
 ['Quantifying change','For a temperature change without a phase change, Q = mcΔT under suitable conditions. Melting can absorb energy while temperature remains approximately constant because particle arrangement and interactions change. For a fixed amount of ideal gas, pV = nRT relates pressure, volume and absolute temperature in kelvin.']
], 'Particle views of solids, liquids and gases beside a convection loop and insulated wall', 'Compare warming water with melting ice. Explain why energy can be transferred without a rise in temperature during the phase change.',[
 q('Which transfer mechanism works through empty space?',['Convection','Thermal radiation','Fluid circulation'],1,'Electromagnetic radiation does not need a material medium.'),
 q('During melting at constant pressure, added energy can mainly…',['Change particle arrangement without raising temperature','Destroy all atoms','Reduce mass to zero'],0,'Energy changes interactions and phase rather than necessarily increasing temperature.')
],phys('14-2-temperature-change-and-heat-capacity'));

const mdn = path => ['MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/'+path];
add('computing','binary','Binary, hexadecimal and digital representation',[
 ['Place value','A bit has two possible values, commonly written 0 and 1. Binary positions represent powers of two. The binary number 101101 represents 32 + 8 + 4 + 1 = 45 in decimal. A byte commonly contains eight bits, giving 256 possible patterns.'],
 ['Representation is agreed','The same bit pattern can represent a number, part of a character, a color channel or a machine instruction depending on the encoding and context. Hexadecimal groups four bits per digit, so binary 1111 is hexadecimal F. Bits have no built-in meaning independent of a representation system.'],
 ['Limits and precision','An unsigned 8-bit integer ranges from 0 to 255. Signed representations reserve patterns for negative values. Finite binary floating-point cannot represent every decimal fraction exactly, which explains some surprising rounding results. Unicode code points identify characters, while UTF-8 specifies a byte encoding; a character does not always occupy one byte.']
], 'An eight-switch binary register and a byte-to-character encoding display', 'Convert 45 to binary and hexadecimal, then explain how the same byte could mean something else in an image file.',[
 q('How many patterns can eight bits represent?',['8','256','1280'],1,'There are 2^8 = 256 distinct patterns.'),
 q('What is binary 1010 in decimal?',['10','12','1010'],0,'8 + 2 = 10.')
],['NIST: Bit','https://csrc.nist.gov/glossary/term/bit']);

add('computing','cpu-memory','CPU, memory and the fetch–decode–execute cycle',[
 ['Functional components','A processor executes instructions using control logic, registers and arithmetic or logical operations. RAM holds working data and instructions; persistent storage retains information without continuous power. Cache is small, fast memory that reduces average access time when recently needed data is reused.'],
 ['Following an instruction','In a simplified cycle, an instruction address is used to fetch an instruction, the instruction is decoded, and the required operation is executed. Results may update registers or memory and the next instruction address changes. Modern processors overlap operations, so this teaching sequence is a model rather than a complete implementation.'],
 ['Performance is multidimensional','Clock frequency alone does not determine application speed. Work per cycle, core count, memory access, software and thermal limits also matter. More RAM can reduce storage paging when memory is insufficient, but does not automatically make every calculation faster. Distinguish capacity, latency and throughput.']
], 'An exploded computer with CPU, cache, RAM, storage and a moving instruction path', 'Trace an instruction that adds two stored numbers. State where operands, temporary results and the saved file belong.',[
 q('Which component usually loses its working contents when power is removed?',['RAM','An offline flash drive','A printed page'],0,'Ordinary RAM is volatile working memory.'),
 q('Which comparison is most reliable?',['Higher clock always means faster software','Performance depends on workload and several hardware factors','Storage capacity equals CPU speed'],1,'Different workloads are limited by different parts of a system.')
],['GCFGlobal: Inside a computer','https://edu.gcfglobal.org/en/computerbasics/inside-a-computer/1/']);

add('computing','logic-gates','Boolean logic, gates and simple circuits',[
 ['Truth values','Boolean logic operates on true and false values. An AND output is true only when both inputs are true; OR is true when at least one input is true; NOT reverses the input. XOR is true when its two inputs differ. A truth table lists outputs for every input combination.'],
 ['Combining gates','Complex circuits can be built from simpler operations. A half-adder computes a sum bit with XOR and a carry bit with AND. With inputs 1 and 1, the sum bit is 0 and carry is 1, representing binary 10. Logic diagrams describe signal relationships rather than actual component sizes.'],
 ['Applying conditions','A login rule might require a valid credential AND an active account. Parentheses matter when combining conditions. Short-circuit evaluation in programming may avoid evaluating the second operand when the first already determines the result. A correct logic expression does not by itself guarantee a secure authentication system.']
], 'Interactive AND, OR, NOT and XOR gates connected to a half-adder', 'Build truth tables for A AND NOT B and A XOR B. Identify the input rows in which they differ.',[
 q('Which gate gives true when exactly one of two inputs is true?',['AND','XOR','NOT'],1,'XOR excludes the case where both inputs are true.'),
 q('For a half-adder with inputs 1 and 1, sum and carry are…',['1 and 0','1 and 1','0 and 1'],2,'Binary 1 + 1 = 10, so sum is 0 and carry is 1.')
],mdn('Glossary/Boolean'));

add('computing','algorithms','Algorithms, searching and complexity',[
 ['A repeatable method','An algorithm gives a finite, precise sequence of steps for a task. Inputs, outputs and assumptions should be stated. Trace tables record changes to variables so you can compare intended behavior with actual execution. Correctness includes edge cases such as empty input and repeated values.'],
 ['Two searches','Linear search checks items one by one and can work on unsorted data. Binary search repeatedly halves a sorted search interval. For a sorted list of 1024 items, about ten halving decisions narrow the interval to one candidate, although exact comparison counts depend on the implementation.'],
 ['Measuring growth','Big-O notation describes an upper bound on growth as input size increases, not an exact time in seconds. Linear search has O(n) worst-case comparisons and binary search O(log n), but sorting costs and data access matter. An algorithm that is asymptotically better may not be faster for every small input.']
], 'A searchable row of indexed values with branching binary-search intervals', 'Trace binary search for an absent value. Explain how interval boundaries change and how the algorithm knows to stop.',[
 q('What is a prerequisite for ordinary binary search?',['Sorted input','An internet connection','A list with no repeated values'],0,'The ordering allows half the remaining interval to be excluded.'),
 q('O(n) describes…',['Exactly n seconds','Growth with input size','The computer’s price'],1,'Complexity describes scaling under a stated cost model.')
],['Khan Academy: Algorithms','https://www.khanacademy.org/computing/computer-science/algorithms']);

add('computing','networks','Networks, packets, DNS and HTTP',[
 ['Layers of communication','Devices communicate using agreed protocols. IP addresses help identify network interfaces and route packets. DNS resolves names to records such as addresses; it is not a search engine. Local Wi-Fi, internet routing and a website’s application are different layers with different possible failures.'],
 ['A request journey','A browser resolves a hostname, establishes a connection and sends an HTTP request. A server returns a response with status, headers and a body. Data may be split across packets that traverse several routers. A successful connection does not prove that an application returned the intended content.'],
 ['Reliability and privacy','TCP provides an ordered, reliable byte stream; UDP provides datagrams without the same built-in delivery guarantees. HTTPS protects HTTP using TLS, helping authenticate the server and encrypt data in transit. Encryption does not guarantee that a website is honest or that information remains private after the server receives it.']
], 'A home network linked through routers to DNS and a web server', 'Trace opening a lesson page. Identify what a DNS failure, a connection failure and an HTTP 404 each mean.',[
 q('What does DNS commonly help a browser do?',['Resolve a hostname to address records','Render 3D triangles','Choose a password'],0,'DNS connects human-readable names with network records.'),
 q('HTTPS primarily protects…',['Data in transit between client and server','Every file on every device forever','Only the font'],0,'TLS secures the communication channel; endpoint behavior remains a separate issue.')
],mdn('Learn_web_development/Extensions/Server-side/First_steps/Client-Server_overview'));

add('computing','databases','Relational databases, keys and queries',[
 ['Structured relationships','A relational database organizes data into tables of rows and columns. A primary key uniquely identifies a row; a foreign key links a row to a referenced key. A learner and a course can have a many-to-many relationship represented by an enrollment table.'],
 ['Avoiding duplication','Normalization reduces unnecessary repetition and the update anomalies it causes. Store a course title once rather than repeating it independently in every enrollment. A join combines related rows for a query; it need not permanently merge the stored tables.'],
 ['Correctness and protection','Constraints enforce rules such as uniqueness and required values. Transactions group operations that should succeed or fail together, for example moving an available seat into an enrollment. Parameterised queries keep data separate from query instructions and help prevent SQL injection. Access control remains necessary even when a query is parameterised.']
], 'Learner, course and enrollment tables connected by primary and foreign keys', 'Design three tables for learners joining several courses. Explain why storing a comma-separated course list in one learner field makes some queries harder.',[
 q('A foreign key mainly…',['Links related records','Encrypts every row','Displays a webpage'],0,'It represents and can enforce a relationship to a referenced key.'),
 q('Why use a parameterised query?',['To separate input data from SQL instructions','To remove all authentication','To guarantee every query is fast'],0,'Treating input as data helps prevent it from changing the query structure.')
],mdn('Glossary/SQL'));

add('computing','cybersecurity','Cybersecurity, authentication and safe design',[
 ['Different security goals','Confidentiality restricts disclosure, integrity protects against unauthorised changes, and availability keeps a service usable. A threat exploits a vulnerability to cause harm; a risk assessment considers likelihood and impact. Backups support recovery but do not prevent every attack.'],
 ['Identity and permission','Authentication checks who or what is making a request; authorisation determines what that identity may do. Multifactor authentication combines different factor types. Passwords should be stored using a suitable salted password-hashing algorithm, not plaintext or reversible encryption chosen for convenience.'],
 ['Practical defenses','Verify unexpected messages through a separate trusted route rather than following a supplied login link. Apply updates, limit permissions and test restoration from backups. A secret API key belongs on the server. Hiding a button in the browser does not enforce authorisation because requests can be made without that interface.']
], 'A browser–server boundary showing public assets, private credentials and permission checks', 'Draw a data-flow diagram for signing in. Mark where the password travels, where the server checks permissions and what should never be sent back to the browser.',[
 q('Checking whether a signed-in user may delete a resource is…',['Authentication','Authorisation','Image compression'],1,'It is a permission decision about an already identified requester.'),
 q('Where should a private payment API key be kept?',['In public HTML','In a screenshot','On the server in protected configuration'],2,'Client-delivered files cannot keep a secret from their recipients.')
],mdn('Web/Security'));

add('computing','graphics-ai','3D graphics, data and responsible AI',[
 ['From mesh to image','A mesh describes geometry using vertices, edges and faces, often triangles. Materials and textures affect appearance; lighting and camera position affect the rendered view. A 3D model is not the object itself and may omit internal structure, use false colors or exaggerate scale for teaching.'],
 ['Efficient interactive scenes','Large textures and dense meshes can consume memory and GPU time. Compression, simpler geometry, lazy loading and preview images can reduce transfer and startup costs. Frame rate depends on device and scene complexity. A small file can still be expensive to render after decompression.'],
 ['Learning from data','A machine-learning model uses patterns learned from examples rather than acquiring guaranteed truth. Training data, evaluation data and real-world use can differ. Generative systems may produce plausible but incorrect output. Evaluate claims against sources, consider representation and bias, and avoid submitting private learning or account information without a clear purpose and permission.']
], 'A triangle mesh with wireframe, textured and simplified versions of the same object', 'Compare a teaching model with a photograph. List what the model makes easier to inspect and what its simplifications might conceal.',[
 q('Which change commonly helps a page load before its 3D scene is needed?',['Loading every model immediately','A thumbnail with click-to-load','Adding larger textures to all scenes'],1,'A lightweight preview can defer the model and viewer cost.'),
 q('A fluent AI answer should be treated as…',['Automatically verified','A claim to evaluate against evidence','Proof that no sources are needed'],1,'Plausible wording is not a guarantee of factual accuracy.')
],mdn('Web/API/WebGL_API/Tutorial/Creating_3D_objects_using_WebGL'));

add('geography','plate-boundaries','Plate boundaries, earthquakes and volcanoes',[
 ['Earth’s outer shell','The lithosphere is divided into moving plates that include crust and uppermost mantle. Plates move relative to each other over a mechanically weaker part of the mantle. Continents do not simply drift independently through a stationary ocean floor; continental and oceanic regions can belong to the same plate.'],
 ['Compare the boundaries','At divergent boundaries, plates move apart and new oceanic crust commonly forms. At convergent boundaries, subduction or continental collision may occur. At transform boundaries, plates slide past each other. The East African Rift illustrates continental extension; oceanic subduction settings can produce deep trenches and volcanic arcs.'],
 ['Hazard and evidence','Earthquake distributions, seafloor ages and geodetic measurements support plate-motion models. A hazard is a potentially damaging process; disaster risk also depends on exposure, vulnerability and capacity. Scientists can assess probabilities and monitor unrest, but cannot reliably predict an exact earthquake time, place and magnitude.']
], 'A plate-boundary cross-section comparing a rift, subduction zone and transform fault', 'Locate earthquakes on a boundary diagram and explain why subduction can produce deeper earthquakes than a simple divergent ridge.',[
 q('At a transform boundary, plates mainly…',['Slide past each other','Always form a volcanic island arc','Stop moving'],0,'Relative motion is largely sideways along the boundary.'),
 q('Why can the same hazard cause different damage in two places?',['Exposure and vulnerability differ','All buildings respond identically','Hazard means guaranteed disaster'],0,'Risk combines the physical process with people, infrastructure and preparedness.')
],['NOAA Ocean Exploration: Plate boundaries','https://oceanexplorer.noaa.gov/ocean-fact/plate-boundaries/']);

add('geography','rock-cycle','Rocks, weathering and the rock cycle',[
 ['Three rock families','Igneous rocks form when magma or lava cools. Sedimentary rocks form through processes including deposition, compaction and cementation, or chemical precipitation. Metamorphic rocks form when existing rocks change under heat, pressure and fluids without fully melting.'],
 ['Different processes','Weathering breaks down or chemically changes material in place; erosion removes and transports it. Freeze-thaw action can widen cracks where water repeatedly freezes. Chemical weathering can dissolve or alter minerals. Biological activity contributes mechanically and chemically.'],
 ['Cycles without a fixed route','Any rock type can enter several pathways. Burial can lead to metamorphism, melting to magma, and exposure to weathering. The cycle is not a timetable in which every rock must pass through each category once. Grain size, layering and mineral composition provide clues, but rock identification requires several observations.']
], 'A rock-cycle landscape with magma, uplift, sediment layers and metamorphic zones', 'Trace two different routes by which an igneous rock could become sedimentary rock. State which processes require transport and which can occur in place.',[
 q('Metamorphism normally occurs…',['Without complete melting','Only after becoming a gas','Only in rivers'],0,'If the rock fully melts, the resulting melt can later form igneous rock.'),
 q('What distinguishes erosion from weathering?',['Erosion involves removal and transport','Weathering always moves sediment downstream','They are always identical'],0,'Weathering acts in place, while erosion mobilizes material.')
],['British Geological Survey: Rocks and minerals','https://www.bgs.ac.uk/discovering-geology/rocks-and-minerals/']);

add('geography','rivers','Drainage basins, rivers and flooding',[
 ['A connected catchment','A drainage basin is the area whose surface water drains toward a shared outlet. A watershed or drainage divide separates adjacent basins. Inputs include precipitation; stores include soil water, groundwater and channels; outputs include river discharge and evapotranspiration. Terminology for watershed varies between regions.'],
 ['From rainfall to discharge','Infiltration moves water into soil, percolation transfers it deeper, and surface runoff travels over land. Impermeable surfaces, saturated soils and intense rainfall can increase rapid runoff. A hydrograph plots river discharge against time; lag time links a rainfall peak to the later discharge peak.'],
 ['Managing flood risk','Floodplains naturally store water during high flows. Urban drainage, wetlands, levees, land-use planning and warning systems can alter risk in different ways. A measure that protects one site may transfer water or risk downstream. Evaluate maintenance, ecological effects and who benefits, rather than assuming one engineering solution fits every basin.']
], 'A drainage-basin relief model with runoff, groundwater and a river hydrograph', 'Compare two similar storms over a vegetated basin and an urbanized basin. Predict hydrograph differences and list assumptions.',[
 q('A drainage divide separates…',['Neighboring catchments','Every river from its tributaries','Rain from snow'],0,'Surface water on different sides generally drains toward different outlets.'),
 q('Why can paving increase rapid runoff?',['It often reduces infiltration','It creates new rainfall','It stops gravity'],0,'Less rainfall enters the ground and more may reach drains and channels quickly.')
],['USGS Water Science School: The water cycle','https://www.usgs.gov/special-topics/water-science-school/science/water-cycle']);

add('geography','coasts','Coasts, waves and sediment transport',[
 ['Waves meet land','Wind transfers energy to surface waves. As waves enter shallow water, interaction with the seabed changes speed and can cause breaking. Coastal erosion includes hydraulic action and abrasion; resistance depends on rock type, joints and wave conditions.'],
 ['Moving sediment','When waves approach a beach at an angle, swash and backwash can produce net alongshore sediment movement. Longshore currents also transport sediment. Headlands and bays affect wave refraction, concentrating or spreading wave energy. Spits can develop where transported sediment accumulates beyond a change in coastline direction.'],
 ['Systems and trade-offs','A sediment budget compares inputs, outputs and storage. A groyne that traps sediment locally can reduce supply farther along the coast. Beaches and dunes can buffer storms but are dynamic. Sea-level change and storm exposure affect management choices; defend, accommodate or retreat involve different social and ecological costs.']
], 'A coast with headlands, bay, spit and arrows for wave approach and sediment movement', 'Draw a sediment budget before and after a groyne is built. Predict a possible downdrift consequence and identify evidence needed to test it.',[
 q('A groyne can affect a distant beach because…',['Sediment is transported along the coast','All beaches are isolated','It stops all tides worldwide'],0,'Interrupting sediment transport can change supply elsewhere.'),
 q('Wave refraction around a headland changes…',['The distribution of wave energy','Earth’s axial tilt','The chemical identity of seawater'],0,'Changing wave direction can concentrate energy on some coastal sections.')
],['NOAA Ocean Service: Longshore currents','https://oceanservice.noaa.gov/education/tutorial_currents/03coastal2.html']);

add('geography','seasons','Latitude, Earth’s tilt and seasons',[
 ['Two motions','Earth rotates on its axis and orbits the Sun. The axis is tilted by about 23.5° relative to the perpendicular to its orbital plane. The tilt’s direction stays approximately fixed over one orbit, so the hemispheres alternately receive more direct sunlight and longer daylight.'],
 ['Energy per area','Low-angle sunlight spreads energy over a larger surface area and travels through more atmosphere. Day length also affects daily incoming solar energy. Opposite hemispheres have opposite astronomical seasons. Earth’s changing distance from the Sun is not the main cause of these seasonal differences.'],
 ['Beyond four-season labels','Near-equatorial places can have smaller annual day-length changes but pronounced wet and dry seasons. Rainfall seasonality depends on atmospheric circulation, topography and oceans as well as solar geometry. Do not apply one temperate four-season calendar to every climate or community.']
], 'A tilted globe at four orbital positions with sunlight and daylight boundaries', 'Keep a model globe’s tilt direction fixed while moving it around a lamp. Compare June sunlight at Uganda, northern Europe and southern Africa.',[
 q('The main astronomical cause of Earth’s seasons is…',['Axial tilt','Daily changes in Earth’s mass','The Moon blocking sunlight each month'],0,'Tilt changes solar angle and day length through the year.'),
 q('When the Northern Hemisphere is tilted toward the Sun, the Southern Hemisphere generally has…',['Its opposite astronomical season','The same day length at every latitude','No sunlight anywhere'],0,'The hemispheres alternate their relative solar exposure.')
],['NASA Space Place: What causes the seasons?','https://spaceplace.nasa.gov/seasons/en/']);

add('geography','weather-climate','Weather, climate and the greenhouse effect',[
 ['Timescales matter','Weather describes atmospheric conditions over short periods; climate describes longer-term distributions, averages and variability. One hot day does not establish a climate trend, and one cold spell does not disprove warming. Compare datasets using consistent time intervals and locations.'],
 ['An energy balance','Earth absorbs sunlight and emits infrared radiation. Greenhouse gases absorb and emit infrared radiation, affecting how energy leaves the lower atmosphere and surface. This differs from explaining warming as simply a hole in the ozone layer. Natural greenhouse warming makes Earth habitable; added greenhouse gases alter the energy balance.'],
 ['Impacts and responses','Mitigation reduces emissions or increases removals; adaptation reduces harm from experienced or expected impacts. Flood-resilient buildings are adaptation, while replacing fossil-fuel electricity with low-emission generation can be mitigation. Evaluate uncertainty, local exposure and trade-offs rather than treating a global average as the exact change in every place.']
], 'An atmosphere cross-section with incoming sunlight and outgoing infrared pathways', 'Compare a daily temperature graph with a multi-decade anomaly graph. Explain what each can and cannot show.',[
 q('Which is primarily an adaptation measure?',['Raising a building above expected flood levels','Reducing methane emissions','Preventing fuel combustion'],0,'It reduces vulnerability to a hazard rather than directly reducing its climatic driver.'),
 q('Greenhouse gases strongly interact with Earth’s outgoing…',['Infrared radiation','Only sound waves','Only visible green light'],0,'Absorption and emission of infrared radiation influence the energy balance.')
],['NASA: The greenhouse effect','https://science.nasa.gov/climate-change/faq/what-is-the-greenhouse-effect/']);

add('geography','maps-gis','Contours, scale, coordinates and GIS',[
 ['From relief to a flat map','A contour joins points of equal elevation. Closely spaced contours generally indicate a steep slope when the interval and map scale are fixed. A contour interval is the vertical difference between neighboring contour levels, not the distance between lines on paper.'],
 ['Scale and coordinates','At 1:50,000 scale, 1 cm on the map represents 500 m on the ground. Latitude measures angular position north or south of the equator; longitude measures east or west relative to a prime meridian. Flattening Earth introduces distortion, so projections preserve some properties at the expense of others.'],
 ['Combining evidence','A geographic information system combines spatial data layers. Raster data represent a grid of cells; vector data use geometries such as points, lines and polygons. Resolution, coordinate reference system, date and data quality affect interpretation. Overlaying two layers can reveal a pattern, but does not establish causation.']
], 'A terrain model that flattens into contour lines with a scale ruler and GIS layers', 'Sketch a hill and valley in three dimensions and match them to contours. Calculate the real distance represented by 3 cm on a 1:50,000 map.',[
 q('On a 1:50,000 map, 3 cm represents…',['150 m','1.5 km','15 km'],1,'3 × 50,000 cm = 150,000 cm = 1,500 m.'),
 q('Closely spaced contours usually indicate…',['A steeper slope','Lower rainfall','A smaller contour interval in every map'],0,'The same vertical change occurs over a shorter horizontal distance.')
],['USGS: What is a topographic map?','https://www.usgs.gov/faqs/what-a-topographic-map']);

add('geography','settlements','Population, settlements and sustainable cities',[
 ['Changes in population','Population change reflects births, deaths, immigration and emigration. A population pyramid shows age and sex composition under a stated classification. A broad base may suggest a large young population, but it is not sufficient alone to forecast exact future growth.'],
 ['Why settlements grow','Transport, employment, water, services, historical decisions and land policy influence settlement patterns. Migration can have several interacting reasons; push and pull categories are useful summaries, not complete accounts of individual lives. Urbanisation refers to an increasing urban share of population, not simply every city getting larger.'],
 ['Evaluating sustainability','Compact development, reliable public transport, accessible services, drainage and green spaces can improve cities, but outcomes depend on design and equitable access. Use indicators such as travel time, housing affordability and flood exposure, disaggregated by neighborhood where possible. A citywide average can hide large inequalities.']
], 'An urban land-use model with transport, housing, drainage and service-access layers', 'Compare two possible locations for a clinic. Consider travel time, population needs, flooding and accessibility rather than straight-line distance alone.',[
 q('Urbanisation means an increase in…',['The proportion living in urban areas','Every building’s height','Only rural births'],0,'It concerns population distribution between urban and nonurban areas.'),
 q('Why examine neighborhood-level indicators?',['City averages can conceal unequal access','Averages are always false','Neighborhoods have no spatial relationships'],0,'Disaggregated data reveal patterns that aggregate statistics may hide.')
],['UN Sustainable Development Goal 11: Cities','https://sdgs.un.org/goals/goal11']);

// Case studies describe particular practices, never an entire people through one object.
function culture(id, title, context, practice, interpretation, model, activity, questions, source) {
  add('culture', id, title, [['People and place',context],['Practice and knowledge',practice],['Reading the evidence',interpretation]], model, activity, questions, source);
}
const ich = (title, path) => ['UNESCO: '+title, 'https://ich.unesco.org/en/'+path];
culture('baganda','Baganda: barkcloth, material knowledge and Buganda',
 'The Baganda are a people associated with Buganda in present-day Uganda. Barkcloth is one particular craft within a much wider living culture; it should not be treated as a description of every Muganda person or of all Ugandans.',
 'Craftspeople harvest inner bark from the mutuba tree and beat it with wooden mallets to expand and soften it. This makes barkcloth a different technology from weaving threads. Knowledge includes selecting material, controlling moisture and judging the fabric during repeated working.',
 'Barkcloth has ceremonial and other uses, while contemporary makers also develop new applications. The object’s shape alone cannot reveal who made it, its occasion or its meaning. Identify the maker and provenance where known, and seek permission before reproducing culturally restricted objects.',
 'A mutuba trunk cross-section, mallet and barkcloth surface with preparation stages',
 'Compare barkcloth with a woven fabric. Describe the physical evidence for their different production methods without ranking one as more advanced.',[
 q('Barkcloth production differs from weaving because it…',['Beats prepared bark rather than interlacing yarn','Requires plastic thread','Has no skilled makers'],0,'The material is worked into a sheet rather than woven from separate threads.'),
 q('What additional information helps interpret a barkcloth object?',['Its maker, context and provenance','Only its color','A stereotype about Uganda'],0,'Context connects a material object with people and use.')
 ],ich('Barkcloth making in Uganda','RL/barkcloth-making-in-uganda-00139'));

culture('basoga','Basoga: Bigwala and ensemble knowledge',
 'Bigwala is a gourd-trumpet music and dance tradition associated with the Busoga Kingdom in Uganda. It is a specific community practice, not a generic label for all African music.',
 'Players coordinate instruments with different pitches to form musical patterns, accompanied by drumming, singing and dancing. The ensemble illustrates how parts distributed among people create a larger whole. Making, maintaining and teaching the instruments are also parts of the heritage.',
 'A 3D trumpet can show the gourd’s form and air path but cannot preserve ensemble timing or social meaning alone. Sound recordings, practitioner explanation and a description of the event are needed alongside geometry. Public performance does not automatically grant unrestricted reuse of a recording.',
 'A gourd trumpet cutaway and an ensemble layout, using documented nonrestricted examples',
 'Annotate which features a 3D instrument model explains and which require listening to or speaking with practitioners.',[
 q('Why is one trumpet model insufficient to explain Bigwala?',['Ensemble coordination and context also matter','Geometry contains every song','All trumpets play themselves'],0,'Living practice includes relationships between performers and occasions.'),
 q('A responsible caption should identify…',['The specific tradition and source','Only the continent','An invented ceremonial meaning'],0,'Specific attribution avoids treating diverse traditions as interchangeable.')
 ],ich('Bigwala','USL/bigwala-gourd-trumpet-music-and-dance-of-the-busoga-kingdom-in-uganda-00749'));

culture('madi','Ma’di: bowl lyres, music and transmission',
 'The Ma’di community’s bowl-lyre music and dance is documented as living heritage in Uganda. Ma’di identities and communities extend beyond a single performance or museum object; learners should distinguish a documented local example from a universal claim.',
 'A bowl lyre combines a resonating body with strings and a supporting frame. String vibration and resonance help explain its sound, while tuning, repertoire and performance are learned skills. Music can carry memory and social relationships that cannot be inferred from measurements alone.',
 'Safeguarding includes opportunities for people to teach and perform, not simply storing an instrument. Ask whose account is being presented, when it was recorded and what permission accompanies it. A model should preserve attribution and avoid inventing meanings for decorative or structural features.',
 'A documented bowl lyre with strings, resonator and frame labels',
 'Separate a physical question about resonance from a cultural question about an occasion for performance. Identify an appropriate source for each.',[
 q('Which feature is directly suited to a 3D cutaway?',['Resonator structure','The complete meaning of every song','A performer’s entire identity'],0,'Geometry can show construction, while interpretation requires additional evidence.'),
 q('Safeguarding a living musical tradition includes…',['Supporting teaching and performance','Only locking away instruments','Replacing practitioners with guessed labels'],0,'Transmission depends on people continuing to practice and teach.')
 ],ich('Ma’di bowl lyre music and dance','USL/ma-di-bowl-lyre-music-and-dance-01187'));

culture('empaako','Western Uganda: Empaako and social belonging',
 'Empaako is a naming tradition among Batooro, Banyoro, Batuku, Batagwenda and Banyabindi communities in western Uganda. Shared practice does not erase differences between these communities or between families.',
 'An empaako is used as a name of address associated with respect and social connection. Learning how and when a name is used requires attention to language and relationships. It is more than a decorative word that can be translated into a single universal meaning.',
 'Unlike a building or instrument, this practice is not primarily a three-dimensional object. A spatial learning resource could illustrate a public, community-approved account of a naming gathering, while voices and language examples remain central. Do not simulate a ceremony as if one diagram were the authoritative version.',
 'An optional community-approved gathering layout; no model is required to learn the naming concept',
 'Explain why a name of address can communicate a relationship. Compare with a familiar form of respectful address without claiming the practices are identical.',[
 q('What is central to understanding Empaako?',['Language, address and relationships','Only the dimensions of a chair','A list of national borders'],0,'Its significance lies in social and linguistic practice.'),
 q('Should one family’s account be presented as universal?',['No; identify its context','Yes; all communities are identical','Only if the diagram is colorful'],0,'Variation must remain visible rather than being flattened into one template.')
 ],ich('Empaako tradition','USL/empaako-tradition-of-the-batooro-banyoro-batuku-batagwenda-and-banyabindi-of-western-uganda-00904'));

culture('kente','Ghana: Akan and Ewe kente weaving',
 'Kente is associated with several weaving communities in Ghana, including Akan and Ewe traditions. A national heritage label should not hide the work of particular weavers or differences in local histories and designs.',
 'Weavers produce narrow strips on looms and join them into larger cloths. Interlacing warp and weft creates patterned structure. Cloth names and choices can connect with sayings, occasions and social identities, but meanings should be documented for the specific example rather than guessed from colors.',
 'Inspecting the back, edges and joins can reveal how a textile was made. A geometric model is useful for thread structure, but a flat pattern is not the whole heritage. Distinguish a maker’s account, a museum description and a retailer’s marketing claim.',
 'An enlarged strip loom, warp–weft crossing and strip-to-cloth assembly',
 'Draw a strip joint and a weave crossing. List which observations are structural and which interpretations need a practitioner’s explanation.',[
 q('Kente cloth can be assembled from…',['Narrow woven strips','A single carved stone','Molten metal only'],0,'Strip weaving and joining are important construction processes.'),
 q('How should a pattern’s meaning be established?',['Through a specific documented account','By guessing from one color','By assuming all weavers use it identically'],0,'Meaning varies with makers, communities and contexts.')
 ],ich('Kente craftsmanship','Decisions/19.COM/7.b.38'));

culture('gnawa','Morocco: Gnawa music and historical memory',
 'Gnawa in Morocco encompasses musical and social practices with connections to histories of African displacement and exchange. It includes sacred and secular settings; a festival presentation is not necessarily equivalent to a ritual context.',
 'Instrument construction, rhythmic coordination, singing and movement work together. Instruments associated with Gnawa include the guembri, a plucked string instrument, and metal qraqeb. Learning the form of an instrument supports, but does not replace, listening and practitioner interpretation.',
 'Terms such as healing describe cultural contexts and beliefs here, not a medical claim of proven treatment. Present histories carefully and avoid reducing musicians to a single ancestry or purpose. For any scanned object or recording, credit the creator and document the permissions and occasion.',
 'A publicly documented guembri and qraqeb with material and sound-production labels',
 'Compare the evidence needed to explain an instrument’s vibration with the evidence needed to explain its place in a community event.',[
 q('Why distinguish festival and ritual contexts?',['A similar sound may have different roles in different settings','They are always identical','Only festivals have musicians'],0,'Occasion and participant meanings affect interpretation.'),
 q('A cultural description of healing is…',['Not automatically evidence of medical effectiveness','A guaranteed medical prescription','A substitute for all contextual research'],0,'Describing a belief or practice does not establish a clinical outcome.')
 ],ich('Gnawa','RL/gnawa-01170'));

culture('mbira','Zimbabwe and Malawi: mbira and sansi',
 'Mbira and sansi are names used for finger-plucked instruments and associated traditions in Zimbabwe and Malawi. Instrument types, tunings and uses vary; one specimen should not stand for every regional musical practice.',
 'Flexible tongues mounted on a support vibrate when plucked, with a soundboard or resonator influencing the resulting sound. Craft knowledge includes selecting, shaping and tuning materials. Playing involves patterns learned through observation, listening and practice.',
 'Three-dimensional inspection can show how a vibrating tongue is fixed and how a resonator is arranged. It cannot establish a repertoire or ceremonial meaning without contextual sources. A caption should identify the instrument type, maker if known and the limits of what the model represents.',
 'A lamellophone with individually labeled tongues, bridge and resonator',
 'Predict how changing the free length of a tongue might affect vibration, then separate that physical prediction from claims about musical tuning systems.',[
 q('Sound begins when the instrument’s tongues…',['Vibrate after being plucked','Turn into air','Become silent supports'],0,'Vibration transfers energy to the surrounding air and resonating structure.'),
 q('Which caption is more responsible?',['A named instrument type with source and context','The instrument of all Africans','An unverified ritual story'],0,'Specific provenance supports accurate comparison.')
 ],['UNESCO: Crafting and playing Mbira/Sansi','https://www.unesco.org/archives/multimedia/document-4751']);

culture('ainu','Ainu: dance, language and living identity',
 'The Ainu are an Indigenous people whose communities include Hokkaidō in northern Japan. Ainu history and contemporary identity extend beyond the dance tradition described here; Indigenous peoples are not confined to the past.',
 'Documented Ainu dance includes circular formations, singing and movements that can relate to animals, work, nature or ceremonial life. Some performances are public celebrations and others have particular ritual contexts. Transmission involves learning movement, song and meaning together.',
 'A movement diagram can clarify formation and sequence, but should not treat a ritual as a generic animation for entertainment. Ask whether recording or reproducing a specific performance is appropriate. Prioritise Ainu voices and describe the provenance of museum or archival material.',
 'A community-approved public dance formation, with optional movement paths rather than a ritual reenactment',
 'Explain what a formation diagram can show and what requires an account from the performers. Avoid treating one dance as a complete description of Ainu life.',[
 q('A respectful account presents Ainu people as…',['A living people with varied experiences','Only figures from a vanished past','Identical to every northern community'],0,'Contemporary identity and diversity must remain visible.'),
 q('Before reproducing a specific performance, check…',['Its permissions and cultural context','Only the camera resolution','Whether it resembles another dance'],0,'Public visibility is not the same as unrestricted permission.')
 ],ich('Traditional Ainu dance','RL/traditional-ainu-dance-00278'));

culture('gayo','Gayo: Saman and coordinated performance',
 'Saman is a tradition of the Gayo people of Aceh in Sumatra, Indonesia. It should be distinguished from other Indonesian dances and from similarly presented performances with different community origins.',
 'Performers form close rows and coordinate singing, clapping and body movement through changing rhythmic patterns. Verses can carry guidance, humor and other meanings. Position and timing matter, so a spatial diagram can help learners see how individual movements form a coordinated ensemble.',
 'A simplified diagram omits voice, training, occasion and community relationships. Safeguarding requires opportunities for younger people to learn from knowledgeable practitioners. Explain a specific documented version rather than prescribing a single costume or gender rule for all times and contexts.',
 'A public-performance row layout with synchronized movement arrows',
 'Trace alternating and simultaneous movements on a row diagram. Explain why a timing diagram alone is not a complete cultural explanation.',[
 q('Saman is specifically associated with…',['Gayo communities in Aceh','Every community in Asia equally','Only a computer animation'],0,'Naming the community gives necessary context.'),
 q('What does an ensemble diagram most directly show?',['Spatial coordination','Every verse’s meaning','Every performer’s identity'],0,'It helps with positions and timing, while language and meaning need other sources.')
 ],ich('Saman dance','lists?USL=00509'));

culture('papua-noken','Papua: noken and fiber knowledge',
 'Noken are knotted or woven bags made in communities in the Papua region of Indonesia. The region contains many peoples and languages, so a single bag cannot represent all Papuan identities.',
 'Makers prepare fibers and form a flexible carrying structure through skilled handwork. Bags can have practical and social roles. Material choices, size and use vary. Close observation of a documented example can reveal the relation between loops, knots, load and flexibility.',
 'A 3D scan preserves surface form but may not explain how the bag was made or who has authority to share its story. Describe the named maker and locality when available. Cultural recognition is not a reason to replace local terms and explanations with a universal outsider definition.',
 'An enlarged noken knot or loop structure and a labeled carrying-bag form',
 'Compare a rigid container with a flexible fiber bag. Explain which differences concern mechanics and which require cultural evidence.',[
 q('Why should a noken example identify locality and maker?',['Papuan communities and practices are diverse','Every bag is identical','Attribution has no educational value'],0,'Specific attribution prevents a regional label from erasing variation.'),
 q('A scan alone may fail to preserve…',['Making skills and social context','Visible surface geometry','Approximate shape'],0,'Living knowledge includes processes and relationships beyond shape.')
 ],ich('Noken craftsmanship','Decisions/7.COM/8.3'));

culture('kalbelia','Kalbelia: song, dance and adaptation in Rajasthan',
 'Kalbelia communities in Rajasthan, India, are associated with song and dance traditions that have adapted to changing social and economic circumstances. An occupational history does not define every contemporary community member.',
 'Performances bring together singing, instruments and movement, including flowing and turning gestures. Knowledge is transmitted through practice rather than only through written notation. A performance is also a social relationship between artists, learners, hosts and audiences.',
 'Avoid describing a community as frozen in an earlier way of life. A public-stage costume may differ from everyday clothing or another context. Use accounts that identify performers and the occasion, and consider who receives recognition or income when recordings and models circulate.',
 'A documented public-stage layout and movement sequence, with credited costume detail if permitted',
 'Compare two descriptions of a performance: one focused only on appearance, another including artists and context. Explain what each leaves out.',[
 q('Cultural adaptation necessarily means a tradition is no longer authentic. Is this a sound assumption?',['No; living traditions can change','Yes; all change erases identity','Only if instruments are visible'],0,'Continuity and creativity can coexist within community-led practice.'),
 q('Which information strengthens a performance caption?',['Artists, occasion and source','An invented timeless stereotype','Only a continent name'],0,'A grounded account identifies people and context.')
 ],ich('Kalbelia traditions','Decisions/5.COM/6.16'));

culture('mongol-ger','Mongolia: the ger as an engineered home',
 'The Mongol ger is a round dwelling associated with mobile pastoral life in Mongolia, while also used in other contemporary settings. Not every Mongolian household has the same livelihood or housing experience.',
 'A collapsible lattice wall, roof poles, central crown, coverings and tension elements form a portable structure. Felt and canvas help manage exposure. Making and assembling a ger involves coordinated knowledge of materials, joints, load paths and household space.',
 'A cutaway can explain portability and structure but should distinguish engineering observations from customs concerning interior space and conduct. These meanings require specific accounts from residents and makers. A ger is a home, not merely a tent-shaped exhibit or a symbol of an unchanging past.',
 'An exploded ger showing lattice wall, roof poles, crown, felt and tension bands',
 'Trace how the parts support the roof, then propose a packing sequence. Identify which interior-use questions need resident knowledge.',[
 q('Which feature contributes to portability?',['A collapsible frame','A permanently cast concrete shell','Immovable foundations in every case'],0,'A frame that dismantles and folds supports transport and reassembly.'),
 q('What should accompany an architectural model?',['Accounts from makers or residents about use','Only guessed customs','A claim that all homes are identical'],0,'Construction and lived meaning are complementary forms of evidence.')
 ],ich('Mongol ger craftsmanship','RL/traditional-craftsmanship-of-the-mongol-ger-and-its-associated-customs-00872'));

culture('bedouin-sadu','Bedouin communities: Al Sadu weaving',
 'Al Sadu is associated with Bedouin weaving knowledge in parts of the Arabian Peninsula. Practices cross modern national boundaries, and the histories of different communities should not be collapsed into one story.',
 'Fibers are prepared, spun and woven, traditionally using a ground loom. Durable textiles can be used in furnishings and other objects. Geometric bands reflect skilled control of thread relationships, repetition and symmetry, while meanings depend on the specific maker and context.',
 'An enlarged weave model can show the difference between warp and weft. It should not assign universal meanings to every motif. Contemporary makers continue to adapt materials, products and teaching methods; change can be part of sustaining a tradition rather than evidence of its disappearance.',
 'A ground loom and enlarged warp-faced weave with repeating geometric bands',
 'Identify repetition and reflection in a permitted textile example. Separate your mathematical observations from any claimed symbolic interpretation.',[
 q('Which conclusion can a weave model support directly?',['How threads interlace','The exact meaning of every motif','All details of a maker’s life'],0,'Geometry reveals structure, while symbolism needs contextual evidence.'),
 q('Why identify a particular community or maker?',['Al Sadu practice has regional and individual variation','All patterns have one global meaning','It prevents any comparison'],0,'Attribution makes comparison more accurate.')
 ],['Abu Dhabi Culture: Al-Sadu','https://abudhabiculture.ae/en/cultural-heritage/intangible/unesco-ich-inscribed-elements/al-sadu']);

culture('seto','Seto: leelo and polyphonic singing',
 'Seto communities are associated with Setomaa around the Estonia–Russia border region. Leelo is a particular polyphonic singing tradition connected with Seto language and identity, not a synonym for every Estonian musical practice.',
 'Polyphony involves simultaneous musical parts. A lead singer and group can have different roles in producing a shared performance. Learning depends on listening, language, memory and participation; the social occasion helps explain the significance of the song.',
 'A spatial arrangement may help learners follow who leads and who responds, but a static model cannot preserve the sound or all the meanings of the words. Use credited recordings and community accounts, and distinguish a staged example from other occasions.',
 'An optional choir-position diagram linked to a credited public recording',
 'Listen to a permitted example and map different vocal roles. Explain why the diagram is a listening aid rather than a substitute for the song.',[
 q('Polyphony refers to…',['Simultaneous musical parts','A single object’s weight','Only the number of audience seats'],0,'The term describes relationships between sounding parts.'),
 q('Why include language context?',['Words and identity contribute to meaning','Songs contain no social knowledge','Geometry translates every verse'],0,'Musical structure alone cannot explain the full practice.')
 ],['UNESCO: Seto heritage and safeguarding','https://ich.unesco.org/en/state/estonia-EE?info=periodic-reporting']);

culture('kihnu','Kihnu: island heritage and everyday knowledge',
 'Kihnu cultural space is associated with island communities in Estonia. Heritage includes relationships between language, clothing, music, craft and everyday life rather than a collection of isolated decorative objects.',
 'Textiles and garments can carry skilled knowledge of materials and patterns, while songs and community events transmit memory. Island setting provides geographical context, but it does not determine one uniform identity or way of life for every resident.',
 'A model of a garment or household object needs a specific source and date. Treat contemporary changes as part of living cultural experience. Tourism and museum display can support visibility while also selecting only some aspects of what residents consider important.',
 'A documented garment construction or household object with maker and date labels',
 'Compare a tourism image with a community-led heritage account. Identify which everyday activities are included or omitted.',[
 q('A cultural space is best understood here as…',['Interrelated living practices and community life','Only an empty display room','Only a national flag'],0,'The concept links practices, people and place.'),
 q('What should a garment caption avoid?',['Claiming every resident dresses identically','Naming its source','Stating its date'],0,'A specific object should not be turned into a universal stereotype.')
 ],ich('Kihnu cultural space','RL/kihnu-cultural-space-00042'));

culture('sami','Sámi: duodji, materials and contemporary creativity',
 'Sámi peoples live across Sápmi in northern parts of Norway, Sweden, Finland and Russia. There are several Sámi languages and diverse livelihoods; reindeer herding is significant in some communities but does not define every Sámi person.',
 'Duodji refers to Sámi craft knowledge linking making, materials, use and identity. Particular objects may use wood, textiles, leather or other materials. Contemporary makers work within and extend inherited knowledge, so craft and present-day design need not be opposites.',
 'Use named makers and specific object descriptions. A 3D scan can show joining, shape and wear, but cannot establish permission to copy a design or confer authenticity. Museum interpretation should include Sámi perspectives rather than only an outsider classification of objects.',
 'A permitted duodji object with joinery, material and maker attribution',
 'Compare an object’s physical function with its attribution and cultural context. Explain why copying its shape is a separate question from learning about it.',[
 q('Which statement is accurate?',['Sámi experiences and livelihoods are diverse','All Sámi people have one occupation','Sámi culture exists only in the past'],0,'Avoid reducing a people to one livelihood or historical image.'),
 q('A scan automatically gives permission to reproduce a design. Is this correct?',['No','Yes','Only if the file is small'],0,'Technical access does not establish cultural or legal permission.')
 ],['Sámi Museum Siida: Duodji and art','https://siida.fi/en/exhibitions/main-exhibition/duodji-sami-craft-and-art-in-siidas-permanent-exhibition/']);

culture('roma','Roma: language, diversity and representation',
 'Roma communities are diverse populations with histories across Europe and beyond. Romani belongs to the Indo-Aryan language family and has several varieties. Not every Roma person speaks Romani, and Roma should not be confused with Romanians as a nationality.',
 'Language, family histories, work, music, literature and contemporary art can all contribute to identity, with substantial variation between communities and individuals. Mobility is part of some histories but is not a universal present-day lifestyle.',
 'Avoid presenting a caravan, costume or musical instrument as an object that defines all Roma. Study self-representation alongside the history of exclusion and stereotypes. A spatial exhibit could map documented histories or display a credited artwork, but a model is optional for learning the central concepts.',
 'Optional geography or exhibition layout using credited community-created material; no generic ethnic model',
 'Rewrite a stereotyped caption into a specific, evidenced description. State which facts refer to a person, a community, a language or a nationality.',[
 q('Which is a responsible claim?',['Roma communities have varied languages and experiences','All Roma are nomadic','Roma and Romanian mean exactly the same thing'],0,'Diversity and precise terminology are essential.'),
 q('What source improves representation?',['Community self-representation with context','A stock stereotype','A guessed universal costume'],0,'People’s own accounts help challenge outsider simplifications.')
 ],['Council of Europe: Romani culture factsheets','https://www.coe.int/en/web/roma-and-travellers/factsheets-on-romani-culture']);

culture('garifuna','Garifuna: language, music and Atlantic histories',
 'Garifuna communities include populations in Belize, Guatemala, Honduras and Nicaragua, with histories connected to Saint Vincent and African and Indigenous Caribbean ancestors. Diaspora experiences add further variation.',
 'Garifuna is an Arawakan language. Oral narratives, singing, drumming and dance transmit histories and knowledge as well as artistic expression. Describing the language family does not reduce the full history of the people to a single origin.',
 'A drum or canoe model can explain construction, but understanding a performance requires language and occasion. Identify the performer, locality and recording context where known. Cultural survival is supported by speakers and learners, not simply by storing sound or geometry in an archive.',
 'A documented drum or canoe with construction details and credited contextual media',
 'Map the difference between ancestral history, present-day residence and language family. Explain why these are related but not interchangeable.',[
 q('Garifuna belongs to which language family?',['Arawakan','Germanic','Uralic'],0,'Language classification is one kind of evidence, not a complete account of identity.'),
 q('An archive alone guarantees continued transmission. Is that sufficient?',['No; active speaking and teaching also matter','Yes; people are unnecessary','Only for small files'],0,'A living language requires opportunities for use and intergenerational learning.')
 ],ich('Language, dance and music of the Garifuna','RL/language-dance-and-music-of-the-garifuna-00001'));

culture('taquile','Taquile: Andean textile art and community life',
 'Taquile is an island in Lake Titicaca, Peru. Its textile traditions are practiced within a particular community and should not be used as a uniform description of every Andean or Indigenous Peruvian person.',
 'Knitting and weaving are everyday skilled activities. Garments such as chullo hats and woven waistbands can relate to social life, agricultural cycles and oral history. Construction methods include looping yarn and interlacing threads, which create different structures.',
 'A model can magnify thread paths and joining techniques. Symbolic interpretations must be tied to a documented example. Tourism can create income and visibility while changing materials, production or meanings; investigate those effects rather than assuming either preservation or destruction automatically.',
 'A documented hat or waistband with enlarged knit and weave structures',
 'Compare a knitted loop with a woven crossing. Then identify questions about a garment’s meaning that cannot be settled by magnification alone.',[
 q('Taquile is located in…',['Lake Titicaca','The Arctic Ocean','The Sahara'],0,'Location helps situate this specific community case study.'),
 q('Which claim about tourism is most careful?',['Its effects depend on local conditions and decisions','It always preserves every meaning','It always destroys every craft'],0,'Economic opportunity and cultural change can occur together.')
 ],ich('Taquile and its textile art','RL/textile-art-of-taquile-00166'));

culture('zapara','Zápara: oral knowledge and the Amazon',
 'Zápara heritage is associated with communities in the Amazon region of Ecuador and Peru. Oral traditions connect language, ecological knowledge and memory; Amazonian peoples should not be described as one undifferentiated culture.',
 'Stories and spoken knowledge can carry observations about plants, animals, places and relationships. Such knowledge is situated and may include restrictions on who may share it. Translating an account can lose wordplay, categories or meanings that exist in the original language.',
 'Do not turn a published reference to a plant into a medical recommendation or assume all knowledge is open for extraction. A landscape model may help locate ecological relationships, but community authority over recording and sharing remains central. Use living speakers’ accounts and avoid unsupported population estimates.',
 'An optional community-approved landscape model without restricted locations or medicinal instructions',
 'Explain why documenting a story requires more than a transcript. Identify questions about speaker, language, permission and intended audience.',[
 q('Which practice supports responsible documentation?',['Permission and contextual attribution','Publishing every restricted location','Treating all Amazonian peoples as identical'],0,'Documentation should respect authority over knowledge and place.'),
 q('A cultural reference to a medicinal plant automatically proves clinical safety. Is this true?',['No','Yes','Only when translated'],0,'Cultural documentation is not a substitute for evidence of medical safety and effectiveness.')
 ],ich('Zápara oral heritage','RL/oral-heritage-and-cultural-manifestations-of-the-zpara-people-00007'));

culture('cherokee','Cherokee: Sequoyah’s syllabary and language learning',
 'Cherokee communities maintain a living language and varied contemporary cultural life. The syllabary developed by Sequoyah is a writing system for Cherokee, not an alternative spelling of English.',
 'In a syllabary, signs represent syllables rather than simply matching individual letters of the English alphabet. Visual resemblance between a Cherokee sign and a Latin letter does not imply the same sound. Learning should use Cherokee language resources and audio rather than guessing pronunciations.',
 'Digital fonts and language technologies can support reading and teaching, but written materials do not replace speakers and conversation. A 3D model is not required to understand the system. If a historical printing or teaching object is modeled, distinguish that artifact from the language itself.',
 'Optional documented printing or classroom artifact; prioritize accessible text and community audio',
 'Use an official syllabary chart to explain the difference between an alphabet and a syllabary. Do not invent translations or pronunciations.',[
 q('Cherokee syllabary signs primarily represent…',['Syllables','English letter names','Only numbers'],0,'It is a syllabic writing system for Cherokee.'),
 q('How should an unfamiliar sign’s sound be learned?',['From Cherokee teaching resources and speakers','By its resemblance to a Latin letter','By guessing its shape'],0,'Visual similarity across writing systems does not determine pronunciation.')
 ],['Cherokee Nation Language Department','https://language.cherokee.gov/']);

culture('maori','Māori: wharenui, place and interpretation',
 'Māori are the Indigenous people of Aotearoa New Zealand, with distinct iwi and hapū identities. A wharenui is a communal meeting house, often associated with a marae; one building does not represent every Māori community.',
 'Carving, weaving and architectural arrangement can connect a house with histories and relationships. A model can show structural form, interior arrangement and the relation between building parts, but specific names and narratives must come from the relevant community.',
 'Do not label carvings with invented ancestor names or treat a sacred or ancestral association as generic decoration. Follow the permissions and descriptions given by custodians. A museum object and an active meeting house may have different contexts and conditions of access.',
 'A permitted wharenui architectural model with community-supplied names and context',
 'Separate structural labels such as roof and wall from interpretive labels supplied by custodians. Explain why both matter and require different evidence.',[
 q('Why identify iwi or hapū context?',['Māori communities and histories are distinct','Every house has the same story','It removes the need for permission'],0,'Specific community context avoids imposing one interpretation everywhere.'),
 q('A carving’s meaning should be based on…',['Its custodians’ documented account','A guess from its shape','A universal decorative code'],0,'Interpretation should remain tied to the relevant people and place.')
 ],['Te Papa: Wharenui','https://collections.tepapa.govt.nz/category/745']);

culture('vanuatu','Vanuatu: sand drawing, memory and geometry',
 'Sand drawing is a living graphic tradition in parts of Vanuatu. It exists among communities with different languages and should not be presented as a single universal writing system for the entire Pacific.',
 'A finger can trace a continuous line across an imagined grid to create a patterned composition. Drawings may support storytelling, memory and communication. Their meaning depends on associated knowledge and explanation rather than visual symmetry alone.',
 'A 3D or animated tracing can show the route of the line, but may strip away context if displayed as decoration only. Use a publicly shareable example with its storyteller or maker credited. Some knowledge may not be appropriate for unrestricted reproduction.',
 'A permitted sand-drawing surface with a step-by-step tracing path and credited explanation',
 'Trace the path of a publicly documented example and describe its geometric properties. Keep the maker’s account distinct from your mathematical description.',[
 q('Why is a sand drawing more than a decorative pattern?',['It may carry knowledge linked to stories and context','Every pattern has one worldwide meaning','Its beauty makes research unnecessary'],0,'Visual form and transmitted meaning work together.'),
 q('Before animating a drawing, verify…',['Permission, source and associated explanation','Only the number of lines','That it fits a stereotype'],0,'A technical recreation should preserve context and respect sharing restrictions.')
 ],ich('Vanuatu sand drawings','RL/sand-drawings-of-vanuatu-00073'));

culture('first-nations-australia','Australia: Aboriginal and Torres Strait Islander diversity',
 'Aboriginal and Torres Strait Islander peoples comprise many distinct nations, languages and communities. These terms are not interchangeable names for a single uniform identity, and living people should not be discussed only as historical subjects.',
 'Objects, artworks and knowledge can express relationships with Country, community and place. A museum example needs its specific cultural attribution where known. Material form alone cannot tell a learner which knowledge is public or who may authorise its reproduction.',
 'Respect Indigenous Cultural and Intellectual Property and community guidance, including restrictions on images, names or cultural material where applicable. Do not invent a generic sacred object or map restricted sites. A learning model should be selected with specific custodians rather than assembled from unrelated symbols.',
 'A specifically attributed, permitted object or landscape teaching model; no generic sacred-object placeholder',
 'Evaluate an object caption for nation or community, maker, place, date and permissions. Identify missing information without filling it with assumptions.',[
 q('Which statement best reflects the diversity involved?',['There are many distinct nations and languages','One object represents everyone','All knowledge is public'],0,'Inclusive labels do not erase specific community identities.'),
 q('Access to a museum image automatically permits every reuse. Is that safe to assume?',['No; check rights and cultural guidance','Yes; all images are unrestricted','Only when used in 3D'],0,'Access, licensing and cultural permission are separate considerations.')
 ],['National Museum of Australia: People, Culture and Country','https://www.nma.gov.au/learn/outreach-programs/people-culture-country']);
