const studies = [
{
  "demo":true, "id":"turnaround","title":"Around the third","artist":"Fretz · Four-bar study",
  "description":"A short original exercise in C. The backing is rendered in your browser. Use Both to hear it with the tab, or L/R to compare the two sides.",
  "duration":10,"pulse":{"at":0,"bpm":96},
  "harmony":[{"at":0,"name":"Dm7"},{"at":2.5,"name":"G7"},{"at":5,"name":"Cmaj7"},{"at":7.5,"name":"A7"}],
  "sequences":[[0,2,"Enclose the third of G7","Dm7 → G7 → Cmaj7","Hear the top of Dm7 turn into the 4 of G7. On beat two, go above and below the 3. Land on it on beat three, then listen for the half step up to 1 of Cmaj7.",1,[[0,0.5,1,1.5,2,3,3.5],[0,0.5,1,1.5,2,2.5,3,3.5],[0,1,1.5,2,3]]]],
  "segments":[
    {"start":0,"end":2.5,"chord":"Dm7","root":2,"scale":"D Dorian","intervals":[0,2,3,5,7,9,10],
     "tags":["bebop","ii–V–I","arpeggio"],"group":"Turnaround in C","style":"swing",
     "title":"Climb from the root to the ninth","tip":"Outline 1–♭3–5–♭7, stretch up to 9 and come back down. Let the offbeats lean toward the next beat.",
     "notes":[[0,0.35,62,3,7],[0.38,0.22,65,2,6],[0.625,0.34,69,1,5],[1.01,0.23,72,1,8],[1.25,0.52,74,1,10],[1.875,0.37,72,1,8],[2.26,0.22,69,1,5]]},
    {"start":2.5,"end":5,"chord":"G7","root":7,"scale":"G Mixolydian","intervals":[0,2,4,5,7,9,10],
     "tags":["enclosure","dominant","chromatic approach"],"group":"Turnaround in C","style":"swing",
     "title":"Surround the 3 from both sides","tip":"Play 4 on beat two, dip to ♯9 on the swung and, then settle on 3. Try singing the target through the two approach notes.",
     "motif":{"name":"Enclose the 3","index":2,"start":3.125,"end":4.125,"steps":["4","♯9","3"],"targets":[2]},
     "notes":[[2.5,0.34,67,2,8],[2.88,0.21,69,1,5],[3.125,0.35,72,1,8],[3.51,0.22,70,1,6],[3.75,0.37,71,1,7],[4.135,0.21,74,1,10],[4.375,0.36,72,1,8],[4.76,0.23,71,1,7]]},
    {"start":5,"end":7.5,"chord":"Cmaj7","root":0,"scale":"C major","intervals":[0,2,4,5,7,9,11],
     "tags":["resolution","major seventh"],"group":"Turnaround in C","style":"swing",
     "title":"Resolve by a half step","tip":"The 3 of G7 sits one fret below the new root. Let that root ring for a beat before you come down through 7 and 5 to 3.",
     "notes":[[5,0.59,72,1,8],[5.625,0.32,71,1,7],[6.01,0.22,67,2,8],[6.25,0.55,64,2,5],[6.875,0.49,67,2,8]]},
    {"start":7.5,"end":10,"chord":"A7","root":9,"scale":"A minor blues","intervals":[0,3,5,6,7,10],
     "tags":["blues","bend","secondary dominant","V/ii"],"group":"Turnaround in C","style":"shuffle",
     "title":"Bend the 4 into the 5","tip":"Bend a whole step and release. Hear the blues ♭3 turn into the major 3, a fret below the root of Dm7 when the loop comes around.",
     "notes":[[7.5,0.33,69,1,5],[7.88,0.21,67,2,8],[8.125,0.96,62,3,7,[[0,0],[0.32,2],[0.71,2],[1,0]]],[9.135,0.21,60,3,5],[9.375,0.55,61,3,6]]}
  ]
}
]
