#pragma once
#include "../coverage.hpp"

namespace jf::curtain {
constexpr float street=-9600,flagstone=street+150,lower=-3200,front=-2640;
constexpr V school{1200,flagstone,-6000},bay{-750,0,-1960},neighbour{-723,lower,-1909};
// The aperture projects beyond the brick face. Both the window frame
// and the actors use the apartment coordinate system, in millimetres.
constexpr float oriel=616;
enum Angle {FAREWELL,UPLOOK,CRANE,PAIR,CHILD,TOAST,COMPANY};

// Follow the picture edit in src/cinema/look/exterior/EDIT.md. Only the
// changes of section in the timing file are needed, no audio or cards.
struct Edit {
    float groove,lift,button;
    float child()const{return groove+6.4f;}
    float toast()const{return groove+12.6f;}
    float company()const{return groove+18.6f;}
    explicit Edit(const Take& take){
        std::ifstream cues(Take::prefix("20")+".marks");
        if(take.id!="20"||!(cues>>groove>>lift>>button)||!(groove>35.6f&&lift>company()+2
            &&button>lift+8&&button<take.duration))
            throw std::runtime_error("Check the send-off cues. Run motion.mts 20");
    }
    Angle angle(float t)const{
        return t<21.3f?FAREWELL:t<26.4f?UPLOOK:t<groove?CRANE:
               t<child()?PAIR:t<toast()?CHILD:t<company()?TOAST:COMPANY;
    }
    Shot cut(float t,float duration)const{
        switch(angle(t)){
            case FAREWELL:return {ESTABLISH,0,21.3f,-1,-1,-1,0};
            case UPLOOK:return {SINGLE,21.3f,26.4f,ADA,-1,-1,0};
            case CRANE:return {WIDE,26.4f,groove,-1,-1,-1,0};
            case PAIR:return {TWO,groove,child(),-1,-1,-1,0};
            case CHILD:return {SINGLE,child(),toast(),ADA,-1,-1,0};
            case TOAST:return {SINGLE,toast(),company(),OKAFOR,-1,-1,0};
            case COMPANY:return {WIDE,company(),duration,-1,-1,-1,0};
        }
    }
};
} // namespace jf::curtain
