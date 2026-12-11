// A careful guess at whether a first name is a woman's or a man's, used only to pick a default
// picture when the client's profile doesn't say. If the name could go either way, or we don't
// know it, the answer is null and the client gets the plain neutral picture. Never shown as a fact.

export type Gender = 'female' | 'male';

const FEMALE = new Set(`
abigail ada adriana aisha alana alexandra alice alicia alisha alison allison alyssa amanda amber amelia amy ana
andrea angela angelica angelina anika anita ann anna anne annette antoinette april arianna ashanti ashley
aaliyah audrey ava barbara beatrice bernadette beverly bianca brenda brianna bridget brittany camille candace
carla carmen carol caroline cassandra catherine cecilia celeste charlene charlotte chelsea cherise cheryl
chloe christina christine cindy claire clara claudia colleen crystal cynthia daisy dana daniela danielle
daphne deborah debra denise desiree diana diane donna dorothy eden elaine eleanor elena elizabeth ella ellen
emily emma erica erin esther eva evelyn faith felicia fiona florence frances gabriela gabrielle gail gemma
georgia geraldine gillian gina gloria grace gwendolyn hailey hannah harriet hazel heather helen hilary holly
imani indira ingrid irene iris isabel isabella jacqueline jada jade janelle janet janice jasmine jeanette
jennifer jenny jessica jillian joan joanna jocelyn josephine joy joyce judith julia julie justine kaitlyn
karen karina kate katherine kathleen kathy katrina kayla keisha kelly kendra kerry-ann kezia kimberly krista
kristen kristina krystal latoya laura lauren leah leanne lena lillian lily linda lisa lorraine louise lucia
lucy lydia lynette madison mandy marcia margaret maria mariah marie marilyn marisa marissa marlene martha
mary maureen maya megan melanie melissa mercedes michelle mikayla mildred miranda molly monica monique
nadia nadine naomi natalie natasha nicole nikita nina nora olivia paige pamela patricia paula pauline
penelope petra phoebe priya rachel radhika raquel rebecca regina renee rhonda rita roberta rochelle rosa
rosemary ruby ruth sabrina samantha sandra sarah sasha savannah selena serena shakira shania shanice shanna
sharon shauna sheila shelly sherry shirley shivani simone sonia sophia sophie stacy stephanie susan suzanne
sylvia tamara tamika tania tanisha tanya tara teresa theresa tiffany tracy trisha ursula valerie vanessa
vashti veronica vicky victoria violet virginia vivian wanda wendy whitney yasmin yolanda yvette yvonne zara
zoe kerdesha chantal chantelle giselle jodi-ann kerri-ann shari-ann nikisha anisha lakshmi savitri sunita
`.trim().split(/\s+/));

const MALE = new Set(`
aaron adam adrian ahmed alan albert alex alexander alfred ali alvin andre andrew anthony antonio arjun arnold
arthur ashton barry ben benjamin bernard bill bobby bradley brandon brian bruce bryan calvin cameron carl
carlos chad charles chris christian christopher clarence clifford colin curtis cyril dale damian damion daniel
darius darnell darren david dean dennis derek desmond devon dexter dominic donald douglas duane dwayne dwight
earl edward edwin eli elijah elliot emmanuel eric ethan eugene evan felix fernando francis frank fred gabriel
gary gavin george gerald gilbert glen gordon graham gregory harold harry hector henry howard hugh ian isaac
ivan jack jacob jake james jamal jared jason jeffrey jeremy jerome jesse joel john jonathan jordan jose joseph
joshua juan julian justin kareem keith kelvin kenneth kenrick kevin kieron kirk kyle lance larry lawrence
leon leonard leroy lewis liam lionel lloyd louis lucas luke malcolm marc marcus mario mark marlon martin marvin
matthew maurice max michael miguel mitchell mohammed nathan neil nicholas nigel noel oliver omar oscar owen
patrick paul peter philip quincy rajesh ralph ramesh randy raphael ray raymond reginald ricardo richard
rick robert roberto rodney roger roland ronald ross roy russell ryan samuel scott sean sebastian shane
shawn sheldon simon stanley stephen steven terrence terry thomas timothy tony travis trevor troy tyrone
victor vincent walter warren wayne wendell william winston xavier zachary rohan ravi vishnu kriston
`.trim().split(/\s+/));

// Endings that are almost always a woman's name in Trinidad (Kerdesha, Nikisha, Gabriella, Jeanette).
const FEMALE_ENDINGS = /(esha|isha|ysha|iesha|ella|elle|ette|anna|ina|ica)$/;

export function guessGender(fullName: string | null | undefined): Gender | null {
  const first = (fullName ?? '').trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z-]/g, '') ?? '';
  if (first.length < 2) return null;
  if (FEMALE.has(first)) return 'female';
  if (MALE.has(first)) return 'male';
  if (FEMALE_ENDINGS.test(first)) return 'female';
  return null;
}
