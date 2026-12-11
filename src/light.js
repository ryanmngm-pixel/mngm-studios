// The crimson light that leaves the model when the build ends (lightTrace.js). The model says where its pin
// is (BuildStage.jsx); the closing eye watches the light come down and takes it in (closingEye.js).
export const light = {
  pin: null, // the pin of light at the end of the build, in px from the stage's top-left
  on: false, // the head is out
  x: 0, // the head, in px from the viewport's top-left
  y: 0,
  arrived: false, // it has reached the closing eye
};
