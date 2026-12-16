// Sample the *posed mesh opening*, including smile, jaw, rounds and closure
// after the scene-specific performance changes. One row per visible face.
#include "direction.hpp"
using namespace jf;
int main(int argc, char** argv){
    try{
        if(argc<2)throw std::runtime_error("Pass one or more book IDs");
        const char* cast[]={"JUNE","FELIX","OKAFOR","ADA"};
        puts("id,speaker,frame,aperture,peak,jaw,press,blink,tuck,dental,rounding");
        for(int n=1;n<argc;n++){
            Take take(argv[n]);rehearse(take);
            for(int i=0;i<int(take.frames.size());i++)for(int k=0;k<4;k++){
                const auto& p=take.at(i).actor[k];
                if(!p.visible)continue;
                auto& e=p.e;
                Head h(Role(k),e);
                const float x=h.mouthCenter(),width=h.mouthWidth();
                float peak=0,center=0;
                for(int q=-20;q<=20;q++){
                    auto mouth=h.lips(x+width*q/20);
                    float mm=mouth.top-mouth.low;
                    if(!std::isfinite(mm)||mm<-.001f)throw std::runtime_error("Invalid lip opening");
                    peak=std::max(peak,mm);
                    if(!q)center=mm;
                }
                // Sample the expression after gesture and dialogue blending.
                // Keep the jaw rounding control before it saturates.
                printf("%s,%s,%d,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f,%.4f\n",
                       argv[n],cast[k],i,center,peak,e.jaw,e.close,e.blink,
                       e.tuck,e.th,e.pucker+.69f*e.funnel);
            }
        }
    }catch(const std::exception& e){fprintf(stderr,"speech: %s\n",e.what());return 1;}
}
