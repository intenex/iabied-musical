// Return the actual rest geometry of the comb in millimetres. The number
// of stations can differ between leads and levels of detail.
#include "subject.hpp"
#include "groom.hpp"

int main(){
    using namespace jf;
    using namespace jf::reference;
    try{
        int id;
        while(std::cin>>id){
            Mesh mesh;
            auto h=subject(role(id),{});
            Groom comb(h,mesh);
            vector<HairStation> rest;
            comb.record=&rest;
            comb.build();
            uint32_t count=rest.size();
            if(fwrite(&count,sizeof(count),1,stdout)!=1)throw std::runtime_error("Write error");
            for(auto& s:rest){
                float row[]={float(s.lock),float(s.index),float(s.segments),float(s.kind),
                    float(s.shaped),s.position.x,s.position.y,s.position.z,s.radius,s.flat};
                if(fwrite(row,sizeof(row),1,stdout)!=1)throw std::runtime_error("Write error");
            }
            fflush(stdout);
        }
        if(!std::cin.eof())throw std::runtime_error("Expected an actor");
    }catch(const std::exception& e){
        fprintf(stderr,"%s\n",e.what());
        return 1;
    }
}
