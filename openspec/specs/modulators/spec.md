# modulators Specification

## Purpose
Modulators produce a value between 0 and 1 that changes the sources they touch. Each one has its own physical behavior, so the same parameter can be moved by hand, left to oscillate, spun, heated or stretched.

## Requirements

### Requirement: Slider
The slider (1 by 3 cells) SHALL follow a vertical drag, with a magnetic center that pulls it to 0.5 when released nearby. When a scene is recalled it SHALL glide to the stored value instead of jumping.

#### Scenario: Drag
- **WHEN** a person drags the slider knob from the bottom to the top
- **THEN** its value rises from near 0 to near 1

### Requirement: Spring
The spring (1 by 3 cells) SHALL rest at 0.5 and, when pulled and released, oscillate around it like a damped spring, bouncing off the ends. Options SHALL include stiffness (loose, medium, stiff), damping (almost none, little, a lot) and its pitch range (vibrato, whole tone, fifth, octave).

#### Scenario: Pluck the spring
- **WHEN** the spring is pulled down and released
- **THEN** its value oscillates around 0.5 and settles over time according to its damping

### Requirement: Wheel
The wheel (2 by 2 cells) SHALL turn with an angle-relative drag and keep spinning after a fling. Its value SHALL be its angle as a fraction of a full turn. A press on its center SHALL toggle friction, so it either slows down or spins freely.

#### Scenario: Fling
- **WHEN** a person flings the wheel and releases it
- **THEN** it keeps turning and gradually slows down while friction is on

### Requirement: Thermal
The thermal (2 by 2 cells) SHALL have four quadrants that heat while touched, faster when the finger moves, and cool down on their own when released. Its value SHALL be half the sum of the quadrant temperatures, capped at 1. Heat SHALL be visible as color and rising haze.

#### Scenario: Warm and cool
- **WHEN** a finger rubs one quadrant for about a second and lifts
- **THEN** the value rises while touched and decreases gradually after release

### Requirement: Goo
The goo (1 by 3 cells) SHALL be an elastic blob hanging from a bar that can be stretched in any direction and wobbles in two dimensions when released. Its value SHALL be how far it is stretched from rest.

#### Scenario: Stretch
- **WHEN** the goo is pulled downward and released
- **THEN** its value rises with the stretch and falls back as it wobbles to rest
