# Sorting household waste from photos

I wanted to see whether a small pretrained network could sort photos of rubbish into five bins (cardboard, glass, metal, paper, plastic) well enough to be useful on a cheap device.

I fine-tuned MobileNetV2 on a public style dataset plus some photos I took in my kitchen. I froze the early layers, added flips and brightness changes, and held back 478 images for testing that the model never saw in training.

Overall test accuracy was 83.3%. Always guessing the biggest class (paper) would only get 24.9%, so it has learned something real. It was not even across classes. Recall was highest for metal (93%) and lowest for plastic (70%). The biggest single mistake was plastic being called glass, which happened 19 times out of 96. Cardboard and paper also get mixed up in both directions (8 and 9 images). Looking through the wrong ones, clear plastic bottles look a lot like glass, especially with a reflection on them. Figure 1 shows where the errors go.

Limits: most photos have a plain background, so I doubt it would do as well on a conveyor belt or in a dark bin. I only did one training run and one split, so the figures could move by a few percent with a different seed. I also did not check speed on the actual device.

If I did it again I would collect many more clear plastic examples under different lighting before touching the model, because I spent two weeks on learning rates which made very little difference.
