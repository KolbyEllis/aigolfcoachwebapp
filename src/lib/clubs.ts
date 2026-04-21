export type ClubProfile = {
  id: string;
  name: string;
  shaft: string;
  family: "driver" | "hybrid" | "iron" | "wedge";
};

export const DEFAULT_CLUBS: ClubProfile[] = [
  {
    id: "titleist-905-driver-10",
    name: "Titleist 905 Driver 10 Loft",
    shaft: "Aldila NV Green NXT 75-S pull shaft",
    family: "driver",
  },
  {
    id: "titleist-tsr2-hybrid",
    name: "Titleist TSR2 Hybrid",
    shaft: "Project X HZRDUS Black Gen 4 80g Hybrid, Stiff, Low Spin, 6.5, 2.1",
    family: "hybrid",
  },
  { id: "taylormade-burner-2-4i", name: "TaylorMade Burner 2.0 4 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-5i", name: "TaylorMade Burner 2.0 5 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-6i", name: "TaylorMade Burner 2.0 6 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-7i", name: "TaylorMade Burner 2.0 7 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-8i", name: "TaylorMade Burner 2.0 8 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-9i", name: "TaylorMade Burner 2.0 9 Iron", shaft: "Graphite shaft", family: "iron" },
  { id: "taylormade-burner-2-pw", name: "TaylorMade Burner 2.0 PW", shaft: "Graphite shaft", family: "wedge" },
  { id: "taylormade-burner-2-aw", name: "TaylorMade Burner 2.0 AW", shaft: "Graphite shaft", family: "wedge" },
  { id: "taylormade-burner-2-sw", name: "TaylorMade Burner 2.0 SW", shaft: "Graphite shaft", family: "wedge" },
  {
    id: "adams-idea-tech-5h",
    name: "Adams Golf Idea Tech OS Ti Hybrid 5 Iron",
    shaft: "YS Hybrid Shafty R Flex, Low Kick, 60g Graphite",
    family: "hybrid",
  },
  {
    id: "adams-idea-tech-6h",
    name: "Adams Golf Idea Tech OS Ti Hybrid 6 Iron",
    shaft: "YS Hybrid Shafty R Flex, Low Kick, 60g Graphite",
    family: "hybrid",
  },
];
